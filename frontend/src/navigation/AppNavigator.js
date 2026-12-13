import React, { useContext } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AuthContext } from '../context/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import MainTabNavigator from './MainTabNavigator';
import ImporMateriScreen from '../screens/ImporMateriScreen';
import LoadingScreen from '../screens/LoadingScreen';
import DetailCatatanScreen from '../screens/DetailCatatanScreen';
import KuisMandiriScreen from '../screens/KuisMandiriScreen';
import LiveQuizHostScreen from '../screens/LiveQuizHostScreen';
import LiveQuizJoinScreen from '../screens/LiveQuizJoinScreen';
import LiveQuizBattleScreen from '../screens/LiveQuizBattleScreen';
import LiveQuizResultScreen from '../screens/LiveQuizResultScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import RoadmapStepDetailScreen from '../screens/RoadmapStepDetailScreen';
import QuizInviteOverlay from '../components/QuizInviteOverlay';
import { colors } from '../theme/colors';

const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

export function navigateFromOutside(name, params) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  }
}

export default function AppNavigator() {
  const { isLoading, userToken } = useContext(AuthContext);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {userToken === null ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="MainApp" component={MainTabNavigator} />
            <Stack.Screen name="ImporMateri" component={ImporMateriScreen} />
            <Stack.Screen name="Loading" component={LoadingScreen} />
            <Stack.Screen name="DetailCatatan" component={DetailCatatanScreen} />
            <Stack.Screen name="KuisMandiri" component={KuisMandiriScreen} />
            <Stack.Screen name="LiveQuizHost" component={LiveQuizHostScreen} />
            <Stack.Screen name="LiveQuizJoin" component={LiveQuizJoinScreen} />
            <Stack.Screen name="LiveQuizBattle" component={LiveQuizBattleScreen} />
            <Stack.Screen name="LiveQuizResult" component={LiveQuizResultScreen} />
            <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
            <Stack.Screen name="RoadmapStepDetail" component={RoadmapStepDetailScreen} />
          </>
        )}
      </Stack.Navigator>
      {userToken !== null && <QuizInviteOverlay navigationRef={navigationRef} />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});