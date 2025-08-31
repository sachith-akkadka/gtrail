// app/signup.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { updateProfile } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { AppLogo } from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth } from '../contexts/auth-context';

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { signup } = useAuth(); // use signup from context
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSignUp = async () => {
    setIsLoading(true);
    try {
      const user: any = await signup!(email, password); // call signup from context
      if (user) {
          await updateProfile(user, { displayName: name });
      }

      toast({ title: 'Account created successfully!', duration: 3000 });
      router.replace('/tasks/page'); // replace so back button doesn't loop
    } catch (error: any) {
      let description = 'An unexpected error occurred. Please try again.';
      if (error.code === 'auth/email-already-in-use') {
        description = 'This email is already in use. Please log in instead.';
      } else if (error.code === 'auth/weak-password') {
        description = 'The password is too weak. Please use a stronger password.';
      }
      toast({
        title: 'Sign Up Failed',
        description,
        variant: 'destructive',
        duration: 3000,
      });
    } finally {
      setIsLoading(false);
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

        <Text style={styles.title}>Sign Up</Text>
        <Text style={styles.description}>Enter your information to create an account</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Max Robinson"
            value={name}
            onChangeText={setName}
            editable={!isLoading}
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="m@example.com"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            editable={!isLoading}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            editable={!isLoading}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={handleSignUp} disabled={isLoading}>
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Create an account</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          Already have an account?{' '}
          <Link href="/login" asChild>
            <Text style={styles.footerLink}>Log in</Text>
          </Link>
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: 'rgba(17, 17, 27, 0.7)',
    borderRadius: 16,
    padding: 20,
  },
  themeToggle: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoIcon: {
    height: 32,
    width: 32,
    color: '#6d28d9',
  },
  logoText: {
    fontSize: 22,
    fontWeight: 'bold',
    marginLeft: 8,
    color: '#9333ea',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 10,
    color: '#fff',
  },
  description: {
    color: '#aaa',
    marginBottom: 16,
  },
  form: {
    gap: 12,
  },
  label: {
    color: '#fff',
    marginTop: 8,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    padding: 10,
    color: '#fff',
  },
  primaryButton: {
    backgroundColor: '#6d28d9',
    padding: 14,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: '#444',
  },
  dividerText: {
    marginHorizontal: 8,
    color: '#aaa',
    fontSize: 12,
  },
  googleButton: {
    borderWidth: 1,
    borderColor: '#888',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  googleButtonText: {
    color: '#fff',
    fontWeight: '500',
  },
  footerText: {
    marginTop: 14,
    textAlign: 'center',
    color: '#ccc',
  },
  footerLink: {
    textDecorationLine: 'underline',
    color: '#6d28d9',
  },
});
