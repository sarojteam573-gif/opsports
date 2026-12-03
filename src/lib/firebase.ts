import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyDAuimo_VUkCMLYLXo1L4wZKC5MCZNQzyE',
  authDomain: 'santosh-88f1e.firebaseapp.com',
  databaseURL: 'https://santosh-88f1e-default-rtdb.firebaseio.com',
  projectId: 'santosh-88f1e',
  storageBucket: 'santosh-88f1e.firebasestorage.app',
  messagingSenderId: '493857604595',
  appId: '1:493857604595:web:fb88df86841acaed224886',
  measurementId: 'G-LGLQ18MFRG',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics optional in restricted environments
    });
}
