import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import orderService, { OrderRequest } from '../services/orderService';
import { formatPrice } from '../utils/formatPrice';
import { ScrollView } from 'react-native-gesture-handler';

export default function CheckoutForm() {
  const router = useRouter();
  const { cart, clearCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    address: '',
    phone: '',
  });

  const total = cart.reduce((sum: number, item: any) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return sum + (price * quantity);
  }, 0);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev: typeof formData) => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    const requiredFields = ['firstName', 'lastName', 'address', 'phone'];
    for (const field of requiredFields) {
      if (!formData[field as keyof typeof formData]) {
        Alert.alert('Erreur', `Le champ ${field} est requis`);
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    
    // Vérifier que l'utilisateur est connecté
    if (!isAuthenticated || !user) {
      Alert.alert(
        'Connexion requise',
        'Vous devez être connecté pour passer une commande.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Se connecter', onPress: () => router.push('/LoginScreen') }
        ]
      );
      return;
    }

    // Vérifier que le panier n'est pas vide
    if (cart.length === 0) {
      Alert.alert('Erreur', 'Votre panier est vide');
      return;
    }

    setIsLoading(true);

    try {
      // Créer une commande pour chaque produit dans le panier
      const errors: string[] = [];
      const successfulOrders: any[] = [];

      for (const item of cart) {
        try {
          const orderRequest: OrderRequest = {
            productId: item.id,
            quantity: item.quantity,
            totalAmount: (Number(item.price) || 0) * (Number(item.quantity) || 0),
            shippingAddress: `${formData.firstName} ${formData.lastName}\n${formData.address}\nTél: ${formData.phone}`,
            notes: `Commande passée via l'application mobile`
          };

          const result = await orderService.createOrder(orderRequest);
          successfulOrders.push(result);
        } catch (error: any) {
          const errorMessage = error.message || `Erreur pour ${item.name}`;
          errors.push(`${item.name}: ${errorMessage}`);
        }
      }

      // Afficher les erreurs s'il y en a
      if (errors.length > 0) {
        const errorText = errors.join('\n\n');
        Alert.alert(
          'Erreurs de commande',
          `Certaines commandes n'ont pas pu être créées:\n\n${errorText}`,
          [
            { text: 'OK', onPress: () => {
              // Si au moins une commande a réussi, rediriger vers la confirmation
              if (successfulOrders.length > 0) {
                router.push('/OrderConfirmation');
              }
            }}
          ]
        );
        return;
      }

      // Rediriger vers la page de confirmation
      router.push('/OrderConfirmation');
    } catch (error: any) {
      console.error('Erreur lors de la création de la commande:', error);
      Alert.alert(
        'Erreur',
        error.message || 'Une erreur est survenue lors de la création de la commande. Veuillez réessayer.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.push('/Cart')}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.title}>Finaliser la commande</Text>
            <Text style={styles.subtitle}>Total: {formatPrice(total)}</Text>
            {user && (
              <Text style={styles.userInfo}>
                Connecté en tant que: {user.username}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={20} color="#7c3aed" />
            <Text style={styles.sectionTitle}>Informations de livraison</Text>
          </View>
          
          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.label}>Prénom *</Text>
              <TextInput
                style={styles.input}
                value={formData.firstName}
                onChangeText={(value: string) => handleInputChange('firstName', value)}
                placeholder="Votre prénom"
                placeholderTextColor="#9ca3af"
              />
            </View>
            <View style={styles.halfInput}>
              <Text style={styles.label}>Nom *</Text>
              <TextInput
                style={styles.input}
                value={formData.lastName}
                onChangeText={(value: string) => handleInputChange('lastName', value)}
                placeholder="Votre nom"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </View>

          <Text style={styles.label}>Adresse *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={formData.address}
            onChangeText={(value: string) => handleInputChange('address', value)}
            placeholder="Votre adresse complète"
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          <Text style={styles.label}>Téléphone *</Text>
          <TextInput
            style={styles.input}
            value={formData.phone}
            onChangeText={(value: string) => handleInputChange('phone', value)}
            placeholder="Votre numéro de téléphone"
            placeholderTextColor="#9ca3af"
            keyboardType="phone-pad"
          />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cart-outline" size={20} color="#7c3aed" />
            <Text style={styles.sectionTitle}>Produits commandés</Text>
          </View>
          {cart.map((item: any, index: number) => {
            const price = Number(item.price) || 0;
            const quantity = Number(item.quantity) || 0;
            const itemTotal = price * quantity;
            
            return (
              <View key={`checkout-${item.id}`} style={styles.cartItem}>
                <View style={styles.cartItemInfo}>
                  <Text style={styles.cartItemName}>{item.name}</Text>
                  <Text style={styles.cartItemDetails}>
                    Quantité: {quantity} × {formatPrice(price)}
                  </Text>
                </View>
                <Text style={styles.cartItemTotal}>
                  {formatPrice(itemTotal)}
                </Text>
              </View>
            );
          })}
          <View style={styles.totalSection}>
            <Text style={styles.totalLabel}>Total de la commande:</Text>
            <Text style={styles.totalAmount}>{formatPrice(total)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="card-outline" size={20} color="#7c3aed" />
            <Text style={styles.sectionTitle}>Paiement</Text>
          </View>
          <View style={styles.paymentMethod}>
            <Ionicons name="cash-outline" size={24} color="#7c3aed" />
            <Text style={styles.paymentText}>Paiement à la livraison</Text>
          </View>
        </View>
      </ScrollView>
      
      <View style={styles.fixedButtonContainer}>
        <TouchableOpacity 
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]} 
          onPress={handleSubmit}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          <View style={styles.buttonContent}>
            <Ionicons 
              name={isLoading ? "hourglass-outline" : "checkmark-circle-outline"} 
              size={20} 
              color="white" 
              style={styles.buttonIcon}
            />
            <Text style={styles.submitButtonText}>
              {isLoading ? 'Traitement en cours...' : 'Confirmer la commande'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  fixedButtonContainer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: '#7c3aed',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: 'white',
    fontWeight: '600',
    opacity: 0.9,
  },
  userInfo: {
    fontSize: 12,
    color: 'white',
    opacity: 0.8,
    marginTop: 4,
  },
  section: {
    margin: 16,
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginLeft: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fafafa',
    marginBottom: 16,
    color: '#1f2937',
  },
  textArea: {
    height: 80,
    paddingTop: 14,
  },
  paymentMethod: {
    padding: 20,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  paymentText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  submitButton: {
    backgroundColor: '#7c3aed',
    paddingVertical: 20,
    paddingHorizontal: 32,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 280,
    shadowColor: '#7c3aed',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: 8,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cartItemInfo: {
    flex: 1,
    marginRight: 12,
  },
  cartItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  cartItemDetails: {
    fontSize: 14,
    color: '#6b7280',
  },
  cartItemTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: '#7c3aed',
  },
  totalSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 20,
    marginTop: 20,
    borderTopWidth: 2,
    borderTopColor: '#e5e7eb',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  totalAmount: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#7c3aed',
  },
});