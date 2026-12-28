/**
 * NexCut.io launch configuration.
 * Keep watermarkEnabled & proPaywallEnabled false while growing visitors!
 * Flip these flags later when ready to enable branding/subscriptions.
 */
export const APP_CONFIG = {
  appName: 'NexCut.io',
  version: '1.0.0',
  watermarkEnabled: false,
  defaultWatermarkText: '',
  proPaywallEnabled: false,
  companionServerUrl: 'https://nexcut-link-engine.onrender.com',
} as const;
