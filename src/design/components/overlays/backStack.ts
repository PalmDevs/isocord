import { IsFocusedContext } from '@react-navigation/native'
import { use, useEffect, useEffectEvent, useState } from 'react'
import { BackHandler, DeviceEventEmitter } from 'react-native'
import { makeMutable } from 'react-native-reanimated'
import { scheduleOnUI } from 'react-native-worklets'
import IsocordBack from '../../../native/IsocordBack'
import { nextModalOrder } from './modalOrder'
import type { NativeEventSubscription } from 'react-native'
import type {
    BackPreviewFrame,
    IsocordBack as IsocordBackModule,
} from '../../../native/IsocordBack'

const HARDWARE_BACK_EVENT = 'hardwareBackPress'

/** Where a layer draws, back to front. A higher level takes Back first, whichever opened last. */
const LEVELS = { page: 0, dock: 1, modal: 2 }

/** What a layer shows while the finger of a Back gesture moves. */
export interface BackPreview {
    /**
     * Worklet for start and progress frames. Takes the touch offset in dp. A new identity ends the gesture.
     * Undefined while there is nothing to move.
     */
    onMove: ((offset: number) => void) | undefined
    /** Runs on the JS thread when the gesture ends, after `onBack` when it was committed. */
    onEnd: (committed: boolean) => void
}

interface BackLayer {
    owner: string
    order: number
    level: number
    onBack: () => void
    onMove: BackPreview['onMove']
    onEnd: BackPreview['onEnd']
}

/** Open layers that can take Back, by owner. Mounted views, not account data. */
const layers = new Map<string, BackLayer>()
/** UI thread handlers for Back progress by owner. */
const touchHandlers = makeMutable<
    Record<string, NonNullable<BackPreview['onMove']>>
>({})
/** The layer that the running gesture started on. */
let gestureOwner: string | undefined
let pressSubscription: NativeEventSubscription | undefined
let gestureUsers = 0
let unsubscribe: (() => void) | undefined

function frontLayer(): BackLayer | undefined {
    let front: BackLayer | undefined
    for (const layer of layers.values())
        if (
            !front ||
            layer.level > front.level ||
            (layer.level === front.level && layer.order > front.order)
        )
            front = layer
    return front
}

function pressFrontLayer(): boolean {
    const front = frontLayer()
    front?.onBack()
    return front !== undefined
}

/** Hands Back to the front layer. Subscribes again each time: the last listener runs first, before the navigator's. */
function syncFrontLayer() {
    const front = frontLayer()
    IsocordBack?.setFrontLayer(front?.owner)
    pressSubscription?.remove()
    pressSubscription = front
        ? BackHandler.addEventListener(HARDWARE_BACK_EVENT, pressFrontLayer)
        : undefined
}

function addLayer(layer: BackLayer): () => void {
    const { owner, onMove, onEnd } = layer
    layers.set(owner, layer)
    if (onMove)
        touchHandlers.modify(handlers => {
            'worklet'
            return { ...handlers, [owner]: onMove }
        })
    syncFrontLayer()
    return () => {
        layers.delete(owner)
        if (onMove)
            touchHandlers.modify(handlers => {
                'worklet'
                const { [owner]: _removed, ...rest } = handlers
                return rest
            })
        if (gestureOwner === owner) {
            gestureOwner = undefined
            onEnd(false)
        }
        syncFrontLayer()
    }
}

function handleFrame({ owner, finished, committed }: BackPreviewFrame) {
    if (!finished) {
        gestureOwner = owner
        return
    }
    const layer = gestureOwner === owner ? layers.get(owner) : undefined
    gestureOwner = undefined
    if (committed && layer && layer === frontLayer()) {
        layer.onBack()
        layer.onEnd(true)
        return
    }
    layer?.onEnd(false)
    // No gesture (a Back button), or the layer went away meanwhile: whatever is in front now takes it.
    if (committed) DeviceEventEmitter.emit(HARDWARE_BACK_EVENT)
}

/** Sends progress frames straight to the UI thread handlers, past a busy JS thread. */
function listenToProgress(back: IsocordBackModule) {
    'worklet'
    back.setProgressListener(frame => {
        touchHandlers.get()[frame.owner]?.(frame.offset)
    })
}

/** Routes native Back gestures to the open layers. Mount once per App. */
export function useBackGestures() {
    useEffect(() => {
        const back = IsocordBack
        if (!back) return
        // A recreated activity mounts a new App before the old one unmounts.
        if (gestureUsers++ === 0) {
            scheduleOnUI(listenToProgress, back)
            unsubscribe = back.onBackPreview(handleFrame)
        }
        return () => {
            if (--gestureUsers === 0) {
                back.setProgressListener(undefined)
                unsubscribe?.()
                unsubscribe = undefined
            }
        }
    }, [])
}

/**
 * Puts a layer on the Back stack while `open`. The front layer takes both the Back press and the gesture's preview,
 * so a layer without a `preview` keeps the ones under it still. Layers stack in the order they opened, a parent
 * under its children. One that isn't `active`, or whose screen isn't focused, is skipped and keeps its place.
 */
export function useBackLayer(
    open: boolean,
    {
        onBack,
        preview,
        active = true,
        level = 'page',
    }: {
        onBack: () => void
        preview?: BackPreview
        active?: boolean
        level?: keyof typeof LEVELS
    },
): void {
    // Overlays outside the navigator have no focus of their own.
    const focused = use(IsFocusedContext) ?? true
    // Taken during render: effects run children first, and would put a parent over them.
    const [opened, setOpened] = useState(() => ({
        open,
        order: nextModalOrder(),
    }))
    if (opened.open !== open)
        setOpened(() => ({ open, order: nextModalOrder() }))
    const { order } = opened
    const onPress = useEffectEvent(onBack)
    const onGestureEnd = useEffectEvent((committed: boolean) =>
        preview?.onEnd(committed),
    )
    const onMove = preview?.onMove
    const enabled = open && active && focused
    useEffect(() => {
        if (!enabled) return
        return addLayer({
            owner: String(order),
            order,
            level: LEVELS[level],
            onBack: () => onPress(),
            onMove,
            onEnd: committed => onGestureEnd(committed),
        })
    }, [enabled, order, level, onMove])
}
