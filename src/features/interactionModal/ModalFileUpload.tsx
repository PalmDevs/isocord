import { Image } from 'expo-image'
import { StyleSheet } from 'react-native-unistyles'
import { formatBytes } from '../../core/format'
import { useSession } from '../../core/react'
import { IconButton } from '../../design/components/buttons/IconButton'
import { showAlert } from '../../design/components/modals/showAlert'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { maxFileSize } from '../chat/composer/commands/files'
import {
    addAttachments,
    pickFiles,
    removeAttachment,
    useAttachments,
} from '../upload'
import { fileLimits } from './fields'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'
import type { PendingAttachment } from '../upload'

/** AttachmentPreview's size in a file's row. */
const PREVIEW_SIZE = 32
const IMAGE_TYPE = 'image/'

/** getFileUploadComponentSubtitle without file types: how many files, and under what size. */
function uploadHint(min: number, max: number, maxSize: string): string {
    if (min > 1)
        return min === max
            ? t('modal.upload.hintExact', { minValues: min, maxSize })
            : t('modal.upload.hintRange', {
                  minValues: min,
                  maxValues: max,
                  maxSize,
              })
    return max === 1
        ? t('modal.upload.hintOne', { maxSize })
        : t('modal.upload.hintUpTo', { maxValues: max, maxSize })
}

/** Why picked files cannot be sent: one is too large, or could not be read. */
export const uploadErrorKey = (files: PendingAttachment[]) =>
    files.some(file => file.error === 'too_large')
        ? 'composer.fileTooLarge'
        : 'error.generic'

/** FileUploadActionComponent's File: a picked file's preview and name, and Remove. A file that cannot be sent says why. */
function FileRow({
    file,
    onRemove,
}: {
    file: PendingAttachment
    onRemove: () => void
}) {
    return (
        <TableRow
            icon={
                file.mimeType.startsWith(IMAGE_TYPE) ? (
                    <Image source={file.previewUri} style={styles.preview} />
                ) : (
                    <TableRowIcon name="AttachmentIcon" />
                )
            }
            label={file.filename || t('modal.upload.unknownFile')}
            subLabel={
                file.state === 'error' ? t(uploadErrorKey([file])) : undefined
            }
            trailing={
                <IconButton
                    icon="XSmallIcon"
                    variant="tertiary"
                    size="sm"
                    accessibilityLabel={t('common.remove')}
                    onPress={onRemove}
                />
            }
        />
    )
}

/**
 * FileUploadActionComponent: the files picked so far, then Upload File, or with as many as it takes, that the limit
 * is reached. They upload as the modal is submitted. File types are not filtered (useFileTypeFiltering).
 */
export function ModalFileUpload({
    component,
    channelId,
    uploadKey,
    onChange,
}: {
    component: ApiComponent
    channelId: string
    /** The upload list the files go in. */
    uploadKey: string
    onChange: () => void
}) {
    const session = useSession()
    const files = useAttachments(uploadKey)
    const { min, max } = fileLimits(component)
    const maxSize = maxFileSize(session, channelId)
    const pick = async () => {
        const picked = await pickFiles({ multiple: max > 1 })
        if (picked.length === 0) return
        if (files.length + picked.length > max)
            return showAlert({
                key: 'modal-too-many-uploads',
                title: t('modal.upload.tooMany'),
                content: t(
                    max === 1
                        ? 'modal.error.filesMaxOne'
                        : 'modal.error.filesMax',
                    { maxValues: max },
                ),
                confirmText: t('common.ok'),
            })
        addAttachments(session, uploadKey, picked, {
            maxFileSize: maxSize,
            defer: true,
        })
        onChange()
    }
    return (
        <TableRowGroup>
            {files.map(file => (
                <FileRow
                    key={file.id}
                    file={file}
                    onRemove={() => {
                        removeAttachment(session, file.id)
                        onChange()
                    }}
                />
            ))}
            {files.length < max ? (
                <TableRow
                    icon={<TableRowIcon name="FileUpIcon" />}
                    label={t(
                        max === 1 ? 'modal.upload.file' : 'modal.upload.files',
                    )}
                    subLabel={uploadHint(min, max, formatBytes(maxSize))}
                    arrow
                    disabled={component.disabled}
                    onPress={() => void pick()}
                />
            ) : (
                <TableRow
                    icon={<TableRowIcon name="CircleCheckIcon" />}
                    label={t('modal.upload.limitReached')}
                    subLabel={t('modal.upload.limitReachedHint')}
                    disabled
                />
            )}
        </TableRowGroup>
    )
}

const styles = StyleSheet.create(theme => ({
    preview: {
        width: PREVIEW_SIZE,
        height: PREVIEW_SIZE,
        borderRadius: theme.radii.xs,
    },
}))
