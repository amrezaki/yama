import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { formatPrice } from '../../utils/formatPrice';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface StockItem {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  category: string;
  imageUrl: string;
  active: boolean;
}

export default function StockScreen() {
  const { user, isAuthenticated } = useAuth();
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [editQuantity, setEditQuantity] = useState('');

  // Charger les données du stock
  const loadStock = async () => {
    try {
      setLoading(true);
      
      // Récupérer le token d'authentification
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        console.log('Aucun token trouvé, impossible de charger les produits personnels');
        setStockItems([]);
        return;
      }

      // Appel à l'API backend pour les produits personnels
      const response = await fetch('http://192.168.1.14:8082/api/stock/products', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('Produits récupérés depuis l\'API stock:', data);
        if (data.status === 'success') {
          setStockItems(data.products);
        } else {
          setStockItems([]);
        }
      } else {
        console.log('Erreur API, aucun produit trouvé');
        setStockItems([]);
      }
    } catch (error) {
      console.error('Erreur lors du chargement du stock:', error);
      setStockItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Mettre à jour la quantité d'un produit
  const updateStockQuantity = async (itemId: number, newQuantity: number) => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        Alert.alert('Erreur', 'Vous devez être connecté pour modifier le stock');
        return;
      }

      const response = await fetch(`http://192.168.1.14:8082/api/stock/products/${itemId}/stock`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ stockQuantity: newQuantity }),
      });

      if (response.ok) {
        const updatedData = await response.json();
        if (updatedData.status === 'success') {
          // Mettre à jour la liste locale
          setStockItems(prevItems =>
            prevItems.map(item =>
              item.id === itemId ? { ...item, stockQuantity: newQuantity } : item
            )
          );
          Alert.alert('Succès', 'Stock mis à jour avec succès dans la base de données !');
          setEditModalVisible(false);
          setSelectedItem(null);
          setEditQuantity('');
        }
      } else {
        Alert.alert('Erreur', 'Impossible de mettre à jour le stock dans la base de données');
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour le stock');
    }
  };

  // Ouvrir le modal d'édition
  const openEditModal = (item: StockItem) => {
    setSelectedItem(item);
    setEditQuantity(item.stockQuantity.toString());
    setEditModalVisible(true);
  };

  // Confirmer la mise à jour
  const confirmUpdate = () => {
    if (!selectedItem || !editQuantity) return;
    
    const newQuantity = parseInt(editQuantity);
    if (isNaN(newQuantity) || newQuantity < 0) {
      Alert.alert('Erreur', 'Veuillez entrer une quantité valide');
      return;
    }

    updateStockQuantity(selectedItem.id, newQuantity);
  };

  // Pull to refresh
  const onRefresh = async () => {
    setRefreshing(true);
    await loadStock();
    setRefreshing(false);
  };

  useEffect(() => {
    loadStock();
  }, []);

  // Rendu d'un élément du stock
  const renderStockItem = ({ item }: { item: StockItem }) => (
    <View style={styles.stockItem}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemName}>{item.name}</Text>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => openEditModal(item)}
        >
          <Ionicons name="pencil" size={20} color="#7c3aed" />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.itemDescription}>{item.description}</Text>
      
      <View style={styles.itemDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Prix:</Text>
          <Text style={styles.detailValue}>{formatPrice(item.price)}</Text>
        </View>
        
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Stock:</Text>
          <View style={styles.stockContainer}>
            <Text style={[
              styles.stockQuantity,
              item.stockQuantity === 0 && styles.stockEmpty,
              item.stockQuantity < 10 && item.stockQuantity > 0 && styles.stockLow
            ]}>
              {item.stockQuantity}
            </Text>
            {item.stockQuantity === 0 && (
              <Text style={styles.stockEmptyText}>Rupture</Text>
            )}
            {item.stockQuantity < 10 && item.stockQuantity > 0 && (
              <Text style={styles.stockLowText}>Faible</Text>
            )}
          </View>
        </View>
        
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Catégorie:</Text>
          <Text style={styles.detailValue}>{item.category || 'Non catégorisé'}</Text>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text style={styles.loadingText}>Chargement du stock...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Gérer mon Stock</Text>
        <Text style={styles.subtitle}>
          {stockItems.length} produit{stockItems.length > 1 ? 's' : ''} en stock
        </Text>
      </View>

      <FlatList
        data={stockItems}
        renderItem={renderStockItem}
        keyExtractor={(item) => `stock-${item.id}`}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>Aucun produit en stock</Text>
          </View>
        }
      />

      {/* Modal d'édition */}
      <Modal
        visible={editModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier le stock</Text>
              <TouchableOpacity
                onPress={() => setEditModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {selectedItem && (
              <>
                <Text style={styles.modalProductName}>{selectedItem.name}</Text>
                <Text style={styles.modalProductPrice}>
                  {formatPrice(selectedItem.price)}
                </Text>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Nouvelle quantité:</Text>
                  <TextInput
                    style={styles.quantityInput}
                    value={editQuantity}
                    onChangeText={setEditQuantity}
                    keyboardType="numeric"
                    placeholder="Entrez la nouvelle quantité"
                    placeholderTextColor="#9ca3af"
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setEditModalVisible(false)}
                  >
                    <Text style={styles.cancelButtonText}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={confirmUpdate}
                  >
                    <Text style={styles.saveButtonText}>Sauvegarder</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
  },
  listContainer: {
    padding: 16,
  },
  stockItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    flex: 1,
  },
  editButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  itemDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  itemDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '600',
  },
  stockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockQuantity: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#10b981',
  },
  stockEmpty: {
    color: '#ef4444',
  },
  stockLow: {
    color: '#f59e0b',
  },
  stockEmptyText: {
    fontSize: 12,
    color: '#ef4444',
    fontWeight: '600',
  },
  stockLowText: {
    fontSize: 12,
    color: '#f59e0b',
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  closeButton: {
    padding: 4,
  },
  modalProductName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  modalProductPrice: {
    fontSize: 16,
    color: '#7c3aed',
    fontWeight: '600',
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  quantityInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9fafb',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  saveButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#7c3aed',
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});

