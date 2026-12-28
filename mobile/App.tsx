import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { CustomerDashboard } from './src/screens/CustomerDashboard';
import { StoreDashboard } from './src/screens/StoreDashboard';
import { AgentDashboard } from './src/screens/AgentDashboard';

function RoleRouter() {
  const { user, token } = useAuth();

  if (!token || !user) {
    return <AuthScreen />;
  }
  if (!user.onboarded) {
    return <OnboardingScreen />;
  }

  // Strict RBAC screen isolation
  switch (user.role) {
    case 'customer':
      return <CustomerDashboard />;
    case 'store':
      return <StoreDashboard />;
    case 'agent':
      return <AgentDashboard />;
    default:
      return <AuthScreen />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RoleRouter />
    </AuthProvider>
  );
}
