// API Configuration for connecting to Spring Boot backend
export const API_CONFIG = {
  // Backend base URL - use IP address for web compatibility
  BASE_URL: 'http://192.168.1.14:8082',
  
  // Image base URL for product images
  IMAGE_BASE_URL: 'http://192.168.1.14:8082',
  
  // API endpoints
  ENDPOINTS: {
    // Authentication
    AUTH: {
      LOGIN: '/api/auth/login',
      REGISTER: '/api/auth/register',
    },
    
    // Products (public endpoints - no auth required)
    PRODUCTS: {
      PUBLIC: '/api/public/products',
      BY_ID: (id: number) => `/api/public/products/${id}`,
      BY_CATEGORY: (category: string) => `/api/public/products/category/${category}`,
      SEARCH: '/api/public/products/search',
    },
    
    // Protected endpoints (require authentication)
    PROTECTED: {
      PRODUCTS: '/api/products',
      PRODUCT_BY_ID: (id: number) => `/api/products/${id}`,
      PRODUCTS_BY_USER: (userId: number) => `/api/products/user/${userId}`,
      UPLOAD_PRODUCT: '/api/products/upload',
    },
    
    // Orders endpoints
    ORDERS: {
      CREATE: '/api/public/orders/create',
      MY_ORDERS: '/api/public/orders/my-orders',
      BY_ID: (id: number) => `/api/public/orders/${id}`,
      ADMIN: {
        CREATE: '/api/public/orders',
        UPDATE_STATUS: (id: number) => `/api/public/orders/${id}/status`,
        DELETE: (id: number) => `/api/public/orders/${id}`,
      }
    }
  }
};

// Helper function to get full API URL
export const getApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};

// Helper function to get full image URL
export const getImageUrl = (imagePath: string): string => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http')) return imagePath;
  return `${API_CONFIG.IMAGE_BASE_URL}${imagePath}`;
};

// Default headers for API requests
export const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

// Headers with authentication token
export const getAuthHeaders = (token: string) => ({
  ...DEFAULT_HEADERS,
  'Authorization': `Bearer ${token}`,
});
