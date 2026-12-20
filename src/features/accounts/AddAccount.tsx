import { StackActions } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack/next'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { accountsStore } from '../../core/accounts'
import { LoginFlow } from '../../core/api/auth'
import { authScreenLayout } from '../auth/authScreenLayout'
import { Login } from '../auth/Login'
import { LoginFlowContext } from '../auth/loginFlowContext'
import { Mfa } from '../auth/Mfa'
import { TokenLogin } from '../auth/TokenLogin'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { AuthStackParams } from '../auth/navigation'

const Stack = createNativeStackNavigator<AuthStackParams>()

type Props = NativeStackScreenProps<{ addAccount: undefined }, 'addAccount'>

/** Login screens for another account, sharing one LoginFlow across login and MFA. */
export function AddAccount({ navigation }: Props) {
    const [flow] = useState(() => new LoginFlow())
    const currentId = useStore(accountsStore, state => state.currentId)
    const [startId] = useState(currentId)

    // A finished login makes the new account current: close the switcher onto its main tabs.
    useEffect(() => {
        if (currentId !== startId)
            navigation.dispatch(StackActions.popTo('main'))
    }, [currentId, startId, navigation])

    return (
        <LoginFlowContext value={flow}>
            <Stack.Navigator
                screenLayout={authScreenLayout}
                initialRouteName="login"
                screenOptions={{ headerShown: false, inactiveBehavior: 'none' }}
            >
                <Stack.Screen name="login" component={Login} />
                <Stack.Screen name="tokenLogin" component={TokenLogin} />
                <Stack.Screen name="mfa" component={Mfa} />
            </Stack.Navigator>
        </LoginFlowContext>
    )
}
