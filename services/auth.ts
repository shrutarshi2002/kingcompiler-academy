
import { 
  signInWithEmailAndPassword, 
  signOut as firebaseSignOut, 
  onAuthStateChanged,
  User 
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { auth } from './firebase';

export interface AdminUser {
  uid: string;
  email: string | null;
  role: 'admin';
}

export const authService = {
  signIn: async (email: string, password: string): Promise<AdminUser> => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Removed domain restriction to allow user's own email identities

      return {
        uid: user.uid,
        email: user.email,
        role: 'admin'
      };
    } catch (error: any) {
      throw new Error(error.message || 'Authentication failed.');
    }
  },

  signOut: async (): Promise<void> => {
    await firebaseSignOut(auth);
  },

  getCurrentUser: (): AdminUser | null => {
    const user = auth.currentUser;
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email,
      role: 'admin'
    };
  },

  onAuthStateChange: (callback: (user: AdminUser | null) => void) => {
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        callback({
          uid: user.uid,
          email: user.email,
          role: 'admin'
        });
      } else {
        callback(null);
      }
    });
  }
};
