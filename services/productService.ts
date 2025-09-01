import axios from 'axios';
import { getApiUrl, getImageUrl, DEFAULT_HEADERS, getAuthHeaders } from '../config/api';
import authService from './authService';
import { handleApiError } from '../utils/errorHandler';

// Product types
export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  minQuantity?: number;
  category?: string;
  imageUrl?: string;
  userId: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRequest {
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  category?: string;
}

export interface ProductSearchParams {
  keyword: string;
  page?: number;
  size?: number;
}

export interface ProductPage {
  content: Product[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

// FIXED API BASE URL - Using IP address for web compatibility
const API_BASE_URL = 'http://192.168.1.14:8082';

class ProductService {
  // Helper function to process product images
  private processProductImages(products: Product[]): Product[] {
    return products.map(product => ({
      ...product,
      imageUrl: product.imageUrl ? getImageUrl(product.imageUrl) : undefined
    }));
  }

  // Helper function to process product page
  private processProductPage(page: ProductPage): ProductPage {
    return {
      ...page,
      content: this.processProductImages(page.content)
    };
  }

  // Get all public products (no authentication required)
  async getPublicProducts(page: number = 0, size: number = 10): Promise<ProductPage> {
    try {
      const url = `${API_BASE_URL}/api/public/products?page=${page}&size=${size}`;
      console.log('Fetching products from:', url);
      const response = await axios.get(
        url,
        { 
          headers: DEFAULT_HEADERS,
          timeout: 15000 // 15 seconds timeout
        }
      );
      console.log('Products fetched successfully:', response.data.count, 'products');
      
      // Transform the API response to match expected ProductPage structure
      const apiData = response.data;
      const transformedData: ProductPage = {
        content: this.processProductImages(apiData.products || []),
        totalElements: apiData.count || 0,
        totalPages: Math.ceil((apiData.count || 0) / size),
        size: size,
        number: page
      };
      
      return transformedData;
    } catch (error: any) {
      console.error('API Error details:', {
        message: error.message,
        code: error.code,
        response: error.response?.status,
        url: error.config?.url
      });
      throw new Error(handleApiError(error, 'Erreur lors du chargement des produits'));
    }
  }

  // Get product by ID (public)
  async getPublicProductById(id: number): Promise<Product> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/public/products/${id}`,
        { headers: DEFAULT_HEADERS }
      );
      return this.processProductImages([response.data])[0];
    } catch (error: any) {
      throw new Error(handleApiError(error, 'Impossible de récupérer le produit'));
    }
  }

  // Get products by category (public)
  async getPublicProductsByCategory(category: string): Promise<Product[]> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/public/products/category/${category}`,
        { headers: DEFAULT_HEADERS }
      );
      
      // Handle both array and object responses
      const products = Array.isArray(response.data) ? response.data : (response.data.products || []);
      return this.processProductImages(products);
    } catch (error: any) {
      throw new Error(handleApiError(error, 'Erreur lors du chargement des produits par catégorie'));
    }
  }

  // Search products (public)
  async searchPublicProducts(params: ProductSearchParams): Promise<ProductPage> {
    try {
      const { keyword, page = 0, size = 10 } = params;
      const response = await axios.get(
        `${API_BASE_URL}/api/public/products/search?keyword=${encodeURIComponent(keyword)}&page=${page}&size=${size}`,
        { headers: DEFAULT_HEADERS }
      );
      
      // Transform the API response to match expected ProductPage structure
      const apiData = response.data;
      const transformedData: ProductPage = {
        content: this.processProductImages(apiData.products || []),
        totalElements: apiData.count || 0,
        totalPages: Math.ceil((apiData.count || 0) / size),
        size: size,
        number: page
      };
      
      return transformedData;
    } catch (error: any) {
      throw new Error(handleApiError(error, 'Erreur lors de la recherche de produits'));
    }
  }

  // Get all products (authenticated)
  async getAllProducts(page: number = 0, size: number = 10): Promise<ProductPage> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await axios.get(
        `${API_BASE_URL}/api/products?page=${page}&size=${size}`,
        { headers: getAuthHeaders(token) }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de récupérer les produits.');
    }
  }

  // Get product by ID (authenticated)
  async getProductById(id: number): Promise<Product> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await axios.get(
        `${API_BASE_URL}/api/products/${id}`,
        { headers: getAuthHeaders(token) }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de récupérer le produit.');
    }
  }

  // Create new product (authenticated)
  async createProduct(productData: ProductRequest): Promise<Product> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await axios.post(
        `${API_BASE_URL}/api/products`,
        productData,
        { headers: getAuthHeaders(token) }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de créer le produit.');
    }
  }

  // Update product (authenticated)
  async updateProduct(id: number, productData: ProductRequest): Promise<Product> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await axios.put(
        `${API_BASE_URL}/api/products/${id}`,
        productData,
        { headers: getAuthHeaders(token) }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de mettre à jour le produit.');
    }
  }

  // Delete product (authenticated)
  async deleteProduct(id: number): Promise<void> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      await axios.delete(
        `${API_BASE_URL}/api/products/${id}`,
        { headers: getAuthHeaders(token) }
      );
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de supprimer le produit.');
    }
  }

  // Get products by user (authenticated)
  async getProductsByUser(userId: number): Promise<Product[]> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const response = await axios.get(
        `${API_BASE_URL}/api/products/user/${userId}`,
        { headers: getAuthHeaders(token) }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de récupérer les produits de l\'utilisateur.');
    }
  }

  // Create product with image upload (authenticated)
  async createProductWithUpload(
    productData: ProductRequest,
    imageFile: any
  ): Promise<Product> {
    try {
      const token = await authService.getToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      const formData = new FormData();
      formData.append('name', productData.name);
      formData.append('description', productData.description);
      formData.append('price', productData.price.toString());
      formData.append('stockQuantity', productData.stockQuantity.toString());
      if (productData.category) {
        formData.append('category', productData.category);
      }
      formData.append('image', imageFile);

      const response = await axios.post(
        `${API_BASE_URL}/api/products/upload`,
        formData,
        {
          headers: {
            ...getAuthHeaders(token),
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw new Error(error.response.data);
      }
      throw new Error('Impossible de créer le produit avec l\'image.');
    }
  }
}

export default new ProductService();
