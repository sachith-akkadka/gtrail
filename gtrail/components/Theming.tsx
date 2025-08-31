import React from 'react';
import { PaperProvider, MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import { useColorScheme } from 'react-native';

export const Theming: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? MD3DarkTheme : MD3LightTheme;
  return <PaperProvider theme={theme}>{children}</PaperProvider>;
};
