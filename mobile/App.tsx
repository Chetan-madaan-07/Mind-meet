import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { UserMe } from "./src/api/auth";
import { meRequest } from "./src/api/auth";
import { clearToken, getToken } from "./src/auth/tokenStorage";
import type { AuthStackParamList } from "./src/navigation/types";
import type { MainStackParamList } from "./src/navigation/types";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { SignupScreen } from "./src/screens/SignupScreen";
import { VoiceCallScreen } from "./src/screens/VoiceCallScreen";
import { colors } from "./src/theme";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserMe | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      setAccessToken(t);
      if (t) {
        try {
          setUser(await meRequest(t));
        } catch {
          await clearToken();
          setAccessToken(null);
        }
      }
      setReady(true);
    })();
  }, []);

  async function handleSignOut() {
    await clearToken();
    setUser(null);
    setAccessToken(null);
  }

  if (!ready) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color={colors.primary} />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="light" />
      {user && accessToken ? (
        <MainStack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <MainStack.Screen name="Dashboard">
            {(props) => (
              <DashboardScreen
                {...props}
                user={user}
                token={accessToken}
                onSignOut={handleSignOut}
              />
            )}
          </MainStack.Screen>
          <MainStack.Screen
            name="VoiceCall"
            component={VoiceCallScreen}
            options={{
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
            }}
          />
        </MainStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login">
            {(props) => (
              <LoginScreen
                {...props}
                onAuthed={async (u) => {
                  const t = await getToken();
                  setAccessToken(t);
                  setUser(u);
                }}
              />
            )}
          </AuthStack.Screen>
          <AuthStack.Screen name="Signup">
            {(props) => (
              <SignupScreen
                {...props}
                onAuthed={async (u) => {
                  const t = await getToken();
                  setAccessToken(t);
                  setUser(u);
                }}
              />
            )}
          </AuthStack.Screen>
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
