// Network configuration for development

// Get the appropriate base URL based on platform
export const getBaseUrl = (): string => {
  // Use IP address for all platforms to ensure connectivity
  return 'http://192.168.1.14:8082';
};

// Alternative IP addresses to try if localhost doesn't work
export const FALLBACK_IPS = [
  'http://localhost:8082',
  'http://127.0.0.1:8082',
  'http://192.168.1.14:8082',
];

// Network timeout configuration
export const NETWORK_CONFIG = {
  timeout: 10000, // 10 seconds
  retries: 3,
};


