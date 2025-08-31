// app/login.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Modal } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { AppLogo } from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth } from '../contexts/auth-context';
import { auth } from '@/lib/firebase';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { login } = useAuth(); // use login from context
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [resetModalVisible, setResetModalVisible] = useState(false);

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      await login!(email, password); // call login from context
      toast({ title: 'Logged in successfully!', duration: 3000 });
      router.replace('/tasks/page');
    } catch (error: any) {
      let description = 'An unexpected error occurred. Please try again.';
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        description = "Invalid credentials. Please check your email and password, or sign up if you don't have an account.";
      }
      toast({ title: 'Login Failed', description, variant: 'destructive', duration: 3000 });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail) {
      toast({ title: 'Email required', description: 'Please enter your email address.', variant: 'destructive', duration: 3000 });
      return;
    }
    setIsResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      toast({
        title: 'Check Your Email',
        description: `If an account exists for ${resetEmail}, you will receive a password reset link.`,
        duration: 3000,
      });
      setResetModalVisible(false);
    } catch {
      toast({
        title: 'Check Your Email',
        description: `If an account exists for ${resetEmail}, you will receive a password reset link.`,
        duration: 3000,
      });
      setResetModalVisible(false);
    } finally {
      setIsResetLoading(false);
      setResetEmail('');
    }
  };

  return (
    <LinearGradient colors={['#6d28d9', '#9333ea', '#111827']} style={styles.container}>
      <View style={styles.card}>
        <View style={styles.themeToggle}><ThemeToggle /></View>

        <View style={styles.logoContainer}>
          <Link href="/" asChild>
            <TouchableOpacity style={styles.logoRow}>
              <AppLogo style={styles.logoIcon} />
              <Text style={styles.logoText}>G-Remind</Text>
            </TouchableOpacity>
          </Link>
        </View>

        <Text style={styles.title}>Log In</Text>
        <Text style={styles.description}>Enter your email below to log in to your account</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Email</Text>
          <TextInput style={styles.input} placeholder="m@example.com" keyboardType="email-address" value={email} onChangeText={setEmail} editable={!isLoading} />

          <Text style={styles.label}>Password</Text>
          <TextInput style={styles.input} placeholder="••••••••" secureTextEntry value={password} onChangeText={setPassword} editable={!isLoading} />

          <TouchableOpacity style={styles.primaryButton} onPress={handleLogin} disabled={isLoading}>
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Log In</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          Don’t have an account?{' '}
          <Link href="/signup" asChild>
            <Text style={styles.footerLink}>Sign up</Text>
          </Link>
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 16 },
  card: {
    backgroundColor: 'rgba(17, 17, 27, 0.7)',
    borderRadius: 16,
    padding: 20,
  },
  themeToggle: { position: 'absolute', top: 16, right: 16 },
  logoContainer: { alignItems: 'center', marginBottom: 12 },
  logoRow: { flexDirection: 'row', alignItems: 'center' },
  logoIcon: { height: 32, width: 32, color: '#6d28d9' },
  logoText: {
    fontSize: 22,
    fontWeight: 'bold',
    marginLeft: 8,
    color: '#9333ea',
  },
  title: { fontSize: 20, fontWeight: '700', marginTop: 10, color: '#fff' },
  description: { color: '#aaa', marginBottom: 16 },
  form: { gap: 12 },
  label: { color: '#fff', marginTop: 8 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    padding: 10,
    color: '#fff',
    marginTop: 6,
  },
  passwordRow: { flexDirection: 'row', justifyContent: 'space-between' },
  forgotPassword: {
    fontSize: 12,
    textDecorationLine: 'underline',
    color: '#aaa',
  },
  primaryButton: {
    backgroundColor: '#6d28d9',
    padding: 14,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#fff', fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 14 },
  line: { flex: 1, height: 1, backgroundColor: '#444' },
  dividerText: { marginHorizontal: 8, color: '#aaa', fontSize: 12 },
  googleButton: {
    borderWidth: 1,
    borderColor: '#888',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  googleButtonText: { color: '#fff', fontWeight: '500' },
  footerText: { marginTop: 14, textAlign: 'center', color: '#ccc' },
  footerLink: { textDecorationLine: 'underline', color: '#6d28d9' },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#1f1f2f',
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  modalDescription: { fontSize: 14, color: '#aaa', marginVertical: 10 },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#888',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginRight: 10,
  },
  cancelButtonText: { color: '#fff' },
});
