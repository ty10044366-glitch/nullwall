// ============================================================================
// NULLWALL — Production Capacitor Configuration (iOS & Android)
// Four-Zero Compliant: Zero Ad SDKs, Zero Tracking, Offline-First Bundle
// ============================================================================

export interface NullwallCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  backgroundColor: string;
  server: {
    androidScheme: 'https' | 'http';
    iosScheme: string;
    cleartext: boolean;
  };
  ios: {
    contentInset: 'automatic' | 'scrollableAxes' | 'never' | 'always';
    allowsLinkPreview: boolean;
    scrollEnabled: boolean;
    preferredContentMode: 'recommended' | 'mobile' | 'desktop';
    backgroundColor: string;
  };
  android: {
    backgroundColor: string;
    allowMixedContent: boolean;
    captureInput: boolean;
    webContentsDebuggingEnabled: boolean;
  };
  plugins: {
    StatusBar: {
      overlaysWebView: boolean;
      style: 'DARK' | 'LIGHT' | 'DEFAULT';
      backgroundColor: string;
    };
    SplashScreen: {
      launchShowDuration: number;
      launchAutoHide: boolean;
      backgroundColor: string;
      showSpinner: boolean;
    };
    Keyboard: {
      resize: 'none' | 'body' | 'ionic' | 'native';
      style: 'DARK' | 'LIGHT' | 'DEFAULT';
    };
  };
}

const config: NullwallCapacitorConfig = {
  appId: 'com.nullwall.game',
  appName: 'NULLWALL',
  webDir: 'dist',
  backgroundColor: '#07090F',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
  },
  ios: {
    contentInset: 'always',
    allowsLinkPreview: false,
    scrollEnabled: false,
    preferredContentMode: 'mobile',
    backgroundColor: '#07090F',
  },
  android: {
    backgroundColor: '#07090F',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#07090F',
    },
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#07090F',
      showSpinner: false,
    },
    Keyboard: {
      resize: 'none',
      style: 'DARK',
    },
  },
};

export default config;
