import { useNavigation } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MAX_RULE_LENGTH, MAX_RULES } from '../../../core/discord/guildSettings'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { Button } from '../../../design/components/buttons/Button'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { TextAreaField } from '../../../design/components/inputs/TextAreaField'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import {
    fetchRulesForm,
    rulesOf,
    updateRules,
} from '../../../stores/memberVerification'
import { showToast } from '../../toasts'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import type { VerificationForm } from '../../../stores/memberVerification'

const log = logger('ServerSettings')

/**
 * The rules members agree to when they join: the TERMS field of the member verification form. Ours: the
 * reference's mobile settings have no editor, the web's Rules Screening has one. One text field per rule.
 */
export function RulesScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    const session = useSession()
    const [form, setForm] = useState<VerificationForm>()
    const guildId = guild?.id
    useEffect(() => {
        if (!guildId) return
        fetchRulesForm(session, guildId)
            .then(setForm)
            .catch(error => log.warn('Could not fetch the rules', error))
    }, [session, guildId])
    return (
        guild &&
        (form ? (
            <RulesForm guildId={guild.id} form={form} />
        ) : (
            <SettingsScaffold title={t('serverSettings.overview.rules')}>
                <ActivityIndicator />
            </SettingsScaffold>
        ))
    )
}

function RulesForm({
    guildId,
    form,
}: {
    guildId: string
    form: VerificationForm
}) {
    const session = useSession()
    const navigation = useNavigation()
    const held = rulesOf(form) ?? []
    const [rules, setRules] = useState(held.length ? held : [''])
    const [submitting, setSubmitting] = useState(false)
    const filled = rules.map(rule => rule.trim()).filter(Boolean)
    const changed = filled.join('\n') !== held.join('\n')
    const setRule = (index: number, text: string) =>
        setRules(rules.map((rule, i) => (i === index ? text : rule)))
    const save = async () => {
        setSubmitting(true)
        try {
            await updateRules(
                session,
                guildId,
                form,
                filled,
                t('serverSettings.overview.rulesAgree'),
            )
            navigation.goBack()
            showToast({ content: t('serverSettings.saved') })
        } catch (error) {
            log.warn('Could not save the rules', error)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        } finally {
            setSubmitting(false)
        }
    }
    return (
        <SettingsScaffold
            title={t('serverSettings.overview.rules')}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={changed}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            {rules.map((rule, index) => (
                <TextAreaField
                    // biome-ignore lint/suspicious/noArrayIndexKey: rules have no ids, a field keeps its place
                    key={index}
                    label={t('serverSettings.overview.ruleNumber', {
                        number: index + 1,
                    })}
                    labelTrailing={
                        <IconButton
                            icon="TrashIcon"
                            variant="icon-only"
                            size="sm"
                            accessibilityLabel={t(
                                'serverSettings.overview.deleteRule',
                            )}
                            onPress={() =>
                                setRules(rules.filter((_, i) => i !== index))
                            }
                        />
                    }
                    value={rule}
                    maxLength={MAX_RULE_LENGTH}
                    editable={!submitting}
                    onChangeText={text => setRule(index, text)}
                />
            ))}
            <View style={styles.add}>
                <Button
                    variant="secondary"
                    icon="PlusSmallIcon"
                    text={t('serverSettings.overview.addRule')}
                    disabled={rules.length >= MAX_RULES || submitting}
                    onPress={() => setRules([...rules, ''])}
                />
            </View>
        </SettingsScaffold>
    )
}

const styles = StyleSheet.create({
    add: { alignItems: 'flex-start' },
})
