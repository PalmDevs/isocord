import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import type { ReactNode } from 'react'
import type { useSaveGuild } from '../shared/useSaveGuild'

/** A settings page with the header's Save button (handleOverviewSaveChanges). */
export function SaveScaffold({
    title,
    save,
    children,
}: {
    title: string
    save: ReturnType<typeof useSaveGuild>
    children: ReactNode
}) {
    return (
        <SettingsScaffold
            title={title}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={save.hasChanges}
                    submitting={save.submitting}
                    onPress={save.save}
                />
            }
        >
            {children}
        </SettingsScaffold>
    )
}
