import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.trim();

if (!API_BASE_URL) {
  throw new Error('EXPO_PUBLIC_API_URL wajib disetel untuk menjalankan aplikasi.');
}

if (!__DEV__ && !/^https:\/\//i.test(API_BASE_URL)) {
  throw new Error('Build rilis hanya boleh menggunakan API melalui HTTPS.');
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // Batas waktu tunggu 60 detik agar proses AI pembuatan materi tidak terputus di tengah jalan
  headers: {
    'Content-Type': 'application/json',
    'Bypass-Tunnel-Reminder': 'true', // Melewati halaman konfirmasi Localtunnel agar API tidak 404/HTML
  },
});

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
}

const AUTH_ERROR_MESSAGES = new Set([
  'Token kedaluwarsa',
  'Token tidak valid',
  'Akses ditolak. Token diperlukan.',
  'Sesi demo lama tidak lagi didukung. Silakan masuk dengan akun.',
]);

// 1. Interceptor Request: Otomatis tempelkan Token JWT
apiClient.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('userToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    console.log(`[API Request] ${config.method.toUpperCase()} => ${config.baseURL}${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 2. Interceptor Response: Tangkap error jaringan & debugging lebih jelas
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      console.log('[API Error] Request Timeout: Koneksi ke server terlalu lambat');
    } else if (!error.response) {
      console.log('[API Error] Network Error: Pastikan HP & Laptop di 1 WiFi dan IP benar');
    } else {
      console.log(`[API Error] Status ${error.response.status}:`, error.response.data);
      const hasAuthHeader = Boolean(
        error.config?.headers?.Authorization || error.config?.headers?.get?.('Authorization')
      );
      if (
        error.response.status === 401 &&
        hasAuthHeader &&
        AUTH_ERROR_MESSAGES.has(error.response?.data?.pesan) &&
        onUnauthorizedCallback
      ) {
        onUnauthorizedCallback(error.response.data.pesan);
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;