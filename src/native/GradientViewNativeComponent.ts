import { codegenNativeComponent } from 'react-native'
import type { CodegenTypes, HostComponent, ViewProps } from 'react-native'

/**
 * Paints its children with a horizontal gradient across its width (GradientView.kt), as Text's `gradientColors`
 * draws enhanced role colours.
 */
export interface NativeProps extends ViewProps {
    /** Two or more ARGB colours, from the left edge to the right. */
    colors: ReadonlyArray<CodegenTypes.Int32>
}

export default codegenNativeComponent<NativeProps>(
    'IsocordGradientView',
) as HostComponent<NativeProps>
