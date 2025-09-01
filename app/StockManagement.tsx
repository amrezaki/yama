import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  TextInput,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Product {
  id: number;
  name: string;
  description: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  imageUrl?: string;
  category: string;
  totalSold: number;
  totalRevenue: number;
  userId: number;
}

export default function StockManagement() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const [products, setProducts] = useState([] as Product[]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null as Product | null);
  const [newStock, setNewStock] = useState('');
  const [addProductModalVisible, setAddProductModalVisible] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    purchasePrice: '',
    sellingPrice: '',
    stock: '',
    category: ''
  });

  const fetchProducts = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        console.log('Aucun token trouvé, utilisation des données locales');
        const storedProducts = await AsyncStorage.getItem(`stock_products_${user?.id}`);
        if (storedProducts) {
          setProducts(JSON.parse(storedProducts));
        } else {
          setProducts([]);
        }
        return;
      }

      const response = await fetch(`http://192.168.1.14:8082/api/stock/products`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('Produits récupérés depuis l\'API:', data);
        setProducts(data);
      } else {
        console.log('Erreur API, utilisation des données locales');
        const storedProducts = await AsyncStorage.getItem(`stock_products_${user?.id}`);
        if (storedProducts) {
          setProducts(JSON.parse(storedProducts));
        } else {
          setProducts([]);
        }
      }
    } catch (error) {
      console.error('Erreur lors du chargement des produits:', error);
      try {
        const storedProducts = await AsyncStorage.getItem(`stock_products_${user?.id}`);
        if (storedProducts) {
          setProducts(JSON.parse(storedProducts));
        } else {
          setProducts([]);
        }
      } catch (storageError) {
        console.error('Erreur stockage local:', storageError);
        setProducts([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProducts();
    setRefreshing(false);
  };

  const updateStock = async () => {
    if (!selectedProduct || !newStock) return;
    
    const stockValue = parseInt(newStock);
    if (isNaN(stockValue) || stockValue < 0) {
      Alert.alert('Erreur', 'Veuillez entrer un nombre valide');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        const currentUserId = user?.id || 1;
        const updatedProducts = products.map((product: Product) =>
          product.id === selectedProduct.id ? { ...product, stock: stockValue } : product
        );
        
        setProducts(updatedProducts);
        await AsyncStorage.setItem(`stock_products_${currentUserId}`, JSON.stringify(updatedProducts));
        Alert.alert('Succès', 'Stock mis à jour (stockage local)');
      } else {
        const response = await fetch(`http://192.168.1.14:8082/api/stock/products/${selectedProduct.id}/stock`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ stockQuantity: stockValue }),
        });

        if (response.ok) {
          const updatedProduct = await response.json();
          const updatedProducts = products.map((product: Product) =>
            product.id === selectedProduct.id ? updatedProduct : product
          );
          setProducts(updatedProducts);
          Alert.alert('Succès', 'Stock mis à jour dans la base de données !');
        } else {
          Alert.alert('Erreur', 'Impossible de mettre à jour le stock dans la base de données');
        }
      }
      
      setModalVisible(false);
      setSelectedProduct(null);
      setNewStock('');
    } catch (error) {
      console.error('Erreur lors de la mise à jour du stock:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour le stock');
    }
  };

  const addProduct = async () => {
    if (!newProduct.name || !newProduct.purchasePrice || !newProduct.sellingPrice || !newProduct.stock) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires');
      return;
    }

    const purchasePriceValue = parseFloat(newProduct.purchasePrice);
    const sellingPriceValue = parseFloat(newProduct.sellingPrice);
    const stockValue = parseInt(newProduct.stock);

    if (isNaN(purchasePriceValue) || isNaN(sellingPriceValue) || isNaN(stockValue)) {
      Alert.alert('Erreur', 'Veuillez entrer des valeurs numériques valides');
      return;
    }

    if (sellingPriceValue <= purchasePriceValue) {
      Alert.alert('Erreur', 'Le prix de vente doit être supérieur au prix d\'achat');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        const currentUserId = user?.id || 1;
        const newProductToAdd: Product = {
          id: Date.now(),
          name: newProduct.name,
          description: '',
          purchasePrice: purchasePriceValue,
          sellingPrice: sellingPriceValue,
          stock: stockValue,
          category: newProduct.category,
          totalSold: 0,
          totalRevenue: 0,
          userId: currentUserId
        };

        const updatedProducts = [...products, newProductToAdd];
        setProducts(updatedProducts);
        await AsyncStorage.setItem(`stock_products_${currentUserId}`, JSON.stringify(updatedProducts));
        Alert.alert('Succès', 'Produit ajouté avec succès (stockage local)');
      } else {
        const response = await fetch(`http://192.168.1.14:8082/api/stock/products`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: newProduct.name,
            purchasePrice: purchasePriceValue,
            sellingPrice: sellingPriceValue,
            stockQuantity: stockValue,
            category: newProduct.category
          }),
        });

        if (response.ok) {
          const savedProduct = await response.json();
          console.log('Produit sauvegardé dans la base de données:', savedProduct);
          setProducts([...products, savedProduct]);
          Alert.alert('Succès', 'Produit ajouté avec succès dans la base de données !');
        } else {
          const errorData = await response.text();
          console.error('Erreur API:', errorData);
          Alert.alert('Erreur', 'Impossible d\'ajouter le produit dans la base de données');
        }
      }
      
      setAddProductModalVisible(false);
      setNewProduct({name: '', purchasePrice: '', sellingPrice: '', stock: '', category: ''});
    } catch (error) {
      console.error('Erreur lors de l\'ajout du produit:', error);
      Alert.alert('Erreur', 'Impossible d\'ajouter le produit');
    }
  };

  const sellProduct = async (productId: number, quantity: number) => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      if (!token) {
        const currentUserId = user?.id || 1;
        const updatedProducts = products.map((product: Product) =>
          product.id === productId
            ? { 
                ...product, 
                stock: Math.max(0, product.stock - quantity),
                totalSold: product.totalSold + quantity,
                totalRevenue: product.totalRevenue + (product.sellingPrice * quantity)
              }
            : product
        );
        
        setProducts(updatedProducts);
        await AsyncStorage.setItem(`stock_products_${currentUserId}`, JSON.stringify(updatedProducts));
        Alert.alert('Succès', `${quantity} unité(s) vendue(s) avec succès (stockage local)`);
      } else {
        const response = await fetch(`http://192.168.1.14:8082/api/stock/products/${productId}/sell`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ quantity }),
        });

        if (response.ok) {
          const updatedProduct = await response.json();
          const updatedProducts = products.map((product: Product) =>
            product.id === productId ? updatedProduct : product
          );
          setProducts(updatedProducts);
          Alert.alert('Succès', `${quantity} unité(s) vendue(s) avec succès dans la base de données !`);
        } else {
          Alert.alert('Erreur', 'Impossible de vendre le produit dans la base de données');
        }
      }
    } catch (error) {
      console.error('Erreur lors de la vente:', error);
      Alert.alert('Erreur', 'Impossible de vendre le produit');
    }
  };

  const getStockStatus = (stock: number) => {
    if (stock === 0) return { color: '#ef4444', text: 'Rupture' };
    if (stock <= 5) return { color: '#f59e0b', text: 'Faible' };
    return { color: '#10b981', text: 'Disponible' };
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const stockStatus = getStockStatus(item.stock);

    return (
      <View style={styles.productCard}>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.productCategory}>{item.category}</Text>
          <Text style={styles.productSellingPrice}>
            Vente: {item.sellingPrice.toFixed(0)} FCFA
          </Text>
          <Text style={styles.productPurchasePrice}>
            Achat: {item.purchasePrice.toFixed(0)} FCFA
          </Text>
          <View style={styles.stockInfo}>
            <View style={[styles.stockIndicator, { backgroundColor: stockStatus.color }]} />
            <Text style={styles.stockText}>
              Stock: {item.stock} - {stockStatus.text}
            </Text>
          </View>
          <Text style={styles.productSold}>
            Vendus: {item.totalSold} | Revenus: {item.totalRevenue.toFixed(0)} FCFA
          </Text>
        </View>
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => {
              setSelectedProduct(item);
              setNewStock(item.stock.toString());
              setModalVisible(true);
            }}
          >
            <MaterialIcons name="edit" size={20} color="#7c3aed" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.sellButton}
            onPress={() => {
              Alert.prompt(
                'Vendre un produit',
                `Combien de ${item.name} voulez-vous vendre ?`,
                [
                  { text: 'Annuler', style: 'cancel' },
                  {
                    text: 'Vendre',
                    onPress: (quantity: string | undefined) => {
                      const qty = parseInt(quantity || '0');
                      if (qty > 0 && qty <= item.stock) {
                        sellProduct(item.id, qty);
                        Alert.alert('Succès', `${qty} ${item.name} vendu(s)`);
                      } else {
                        Alert.alert('Erreur', 'Quantité invalide');
                      }
                    }
                  }
                ],
                'plain-text',
                '1'
              );
            }}
            disabled={item.stock === 0}
          >
            <MaterialIcons 
              name="shopping-cart" 
              size={20} 
              color={item.stock === 0 ? "#ccc" : "#10b981"} 
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.simpleHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#7c3aed" />
        </TouchableOpacity>
        <Text style={styles.simpleTitle}>Gestion de Stock</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity 
            onPress={() => setReportModalVisible(true)} 
            style={styles.reportButton}
          >
            <Ionicons name="bar-chart" size={24} color="#7c3aed" />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => setAddProductModalVisible(true)} 
            style={styles.addButton}
          >
            <Ionicons name="add" size={24} color="#7c3aed" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.userInfoContainer}>
        <Text style={styles.userInfoText}>
          👤 Vos produits personnels ({products.length} article{products.length > 1 ? 's' : ''})
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#6b7280" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={products.filter((product: Product) =>
          product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          product.category.toLowerCase().includes(searchQuery.toLowerCase())
        )}
        renderItem={renderProduct}
        keyExtractor={(item: Product) => item.id.toString()}
        style={styles.productList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Modal pour modifier le stock */}
      {modalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Modifier le stock</Text>
            {selectedProduct && (
              <View style={styles.modalProductInfo}>
                <Text style={styles.modalProductName}>{selectedProduct.name}</Text>
                <Text style={styles.modalProductCategory}>{selectedProduct.category}</Text>
              </View>
            )}
            <TextInput
              style={styles.stockInput}
              placeholder="Nouveau stock"
              value={newStock}
              onChangeText={setNewStock}
              keyboardType="numeric"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setModalVisible(false);
                  setSelectedProduct(null);
                  setNewStock('');
                }}
              >
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={updateStock}
              >
                <Text style={styles.saveButtonText}>Sauvegarder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Modal pour ajouter un produit */}
      {addProductModalVisible && (
        <View style={styles.modalOverlay}>
          <ScrollView 
            style={styles.modalScrollView}
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={true}
          >
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Ajouter un produit</Text>
              
              <View style={styles.privateProductInfo}>
                <Text style={styles.privateProductText}>
                  🔒 Ce produit sera visible uniquement par vous
                </Text>
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nom du produit *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Ventilateur Mural ROCH"
                  value={newProduct.name}
                  onChangeText={(text: string) => setNewProduct({...newProduct, name: text})}
                />
              </View>
              
 
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Prix d'achat (FCFA) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 35000"
                  value={newProduct.purchasePrice}
                  onChangeText={(text: string) => setNewProduct({...newProduct, purchasePrice: text})}
                  keyboardType="numeric"
                />
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Prix de vente (FCFA) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 45000"
                  value={newProduct.sellingPrice}
                  onChangeText={(text: string) => setNewProduct({...newProduct, sellingPrice: text})}
                  keyboardType="numeric"
                />
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Quantité initiale *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 15"
                  value={newProduct.stock}
                  onChangeText={(text: string) => setNewProduct({...newProduct, stock: text})}
                  keyboardType="numeric"
                />
              </View>
              
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Catégorie</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Électroménager (optionnel)"
                  value={newProduct.category}
                  onChangeText={(text: string) => setNewProduct({...newProduct, category: text})}
                />
              </View>
              
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => {
                    setAddProductModalVisible(false);
                    setNewProduct({name: '', purchasePrice: '', sellingPrice: '', stock: '', category: ''});
                  }}
                >
                  <Text style={styles.cancelButtonText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={addProduct}
                >
                  <Text style={styles.saveButtonText}>Ajouter</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      )}

      {/* Modal de rapport détaillé */}
      {reportModalVisible && (
        <View style={styles.modalOverlay}>
          <ScrollView 
            style={styles.modalScrollView}
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={true}
          >
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Rapport Détaillé</Text>
              
              <View style={styles.reportSection}>
                <Text style={styles.reportSectionTitle}>Résumé Global</Text>
                <View style={styles.reportCard}>
                  <Text style={styles.reportLabel}>Total des ventes:</Text>
                  <Text style={styles.reportValue}>
                    {products.reduce((sum: number, p: Product) => sum + p.totalSold, 0)} unités
                  </Text>
                </View>
                <View style={styles.reportCard}>
                  <Text style={styles.reportLabel}>Revenus totaux:</Text>
                  <Text style={styles.reportValue}>
                    {products.reduce((sum: number, p: Product) => sum + p.totalRevenue, 0).toFixed(0)} FCFA
                  </Text>
                </View>
                <View style={styles.reportCard}>
                  <Text style={styles.reportLabel}>Bénéfice total:</Text>
                  <Text style={styles.reportValue}>
                    {products.reduce((sum: number, p: Product) => sum + (p.totalRevenue - (p.purchasePrice * p.totalSold)), 0).toFixed(0)} FCFA
                  </Text>
                </View>
                <View style={styles.reportCard}>
                  <Text style={styles.reportLabel}>Stock total:</Text>
                  <Text style={styles.reportValue}>
                    {products.reduce((sum: number, p: Product) => sum + p.stock, 0)} unités
                  </Text>
                </View>
              </View>

              <View style={styles.reportSection}>
                <Text style={styles.reportSectionTitle}>Détail par Produit</Text>
                {products.map((product: Product) => {
                  const profit = product.totalRevenue - (product.purchasePrice * product.totalSold);
                  const profitMargin = product.totalSold > 0 ? (profit / product.totalRevenue * 100) : 0;
                   
                  return (
                    <View key={product.id} style={styles.productReportCard}>
                      <Text style={styles.productReportName}>{product.name}</Text>
                      <View style={styles.productReportDetails}>
                        <Text style={styles.productReportText}>
                          Vendus: {product.totalSold} | Stock: {product.stock}
                        </Text>
                        <Text style={styles.productReportText}>
                          Revenus: {product.totalRevenue.toFixed(0)} FCFA
                        </Text>
                        <Text style={styles.productReportText}>
                          Bénéfice: {profit.toFixed(0)} FCFA ({profitMargin.toFixed(1)}%)
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View style={styles.reportSection}>
                <Text style={styles.reportSectionTitle}>Par Catégorie</Text>
                {Array.from(new Set(products.map((p: Product) => p.category))).map((category) => {
                  const categoryProducts = products.filter((p: Product) => p.category === category);
                  const totalSold = categoryProducts.reduce((sum: number, p: Product) => sum + p.totalSold, 0);
                  const totalRevenue = categoryProducts.reduce((sum: number, p: Product) => sum + p.totalRevenue, 0);
                  const totalProfit = categoryProducts.reduce((sum: number, p: Product) => sum + (p.totalRevenue - (p.purchasePrice * p.totalSold)), 0);
                   
                  return (
                    <View key={category} style={styles.categoryReportCard}>
                      <Text style={styles.categoryReportName}>{category}</Text>
                      <Text style={styles.categoryReportText}>
                        Vendus: {totalSold} | Revenus: {totalRevenue.toFixed(0)} FCFA | Bénéfice: {totalProfit.toFixed(0)} FCFA
                      </Text>
                    </View>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={() => setReportModalVisible(false)}
              >
                <Text style={styles.saveButtonText}>Fermer</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  simpleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    padding: 8,
    marginRight: 15,
  },
  simpleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    flex: 1,
    textAlign: 'center',
  },
  addButton: {
    padding: 8,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reportButton: {
    padding: 8,
    marginRight: 8,
  },
  userInfoContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 15,
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userInfoText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7c3aed',
    textAlign: 'center',
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 20,
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    color: '#1f2937',
  },
  productList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  productCard: {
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
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  productCategory: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  stockInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  stockText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editButton: {
    padding: 8,
    marginRight: 8,
  },
  sellButton: {
    padding: 8,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    zIndex: 1000,
    paddingTop: 30,
    paddingBottom: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxWidth: 420,
    height: '95%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 15,
    textAlign: 'center',
  },
  modalProductInfo: {
    marginBottom: 15,
    padding: 15,
    backgroundColor: '#f9fafb',
    borderRadius: 8,
  },
  modalProductName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  modalProductCategory: {
    fontSize: 14,
    color: '#6b7280',
  },
  stockInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    marginBottom: 15,
    backgroundColor: '#fff',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 6,
  },
  cancelButton: {
    backgroundColor: '#f3f4f6',
  },
  saveButton: {
    backgroundColor: '#7c3aed',
  },
  cancelButtonText: {
    color: '#6b7280',
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    marginBottom: 12,
    backgroundColor: '#fff',
    minHeight: 50,
  },
  textArea: {
    minHeight: 80,
    paddingTop: 12,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 15,
    color: '#6b7280',
    marginBottom: 6,
    fontWeight: '600',
  },
  modalScrollView: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  modalScrollContent: {
    flexGrow: 1,
    paddingVertical: 15,
    paddingBottom: 20,
  },
  productSellingPrice: {
    fontSize: 14,
    color: '#10b981',
    fontWeight: '600',
    marginBottom: 2,
  },
  productPurchasePrice: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 2,
  },
  productSold: {
    fontSize: 12,
    color: '#7c3aed',
    fontWeight: '500',
    marginTop: 4,
  },
  reportSection: {
    marginBottom: 20,
  },
  reportSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  reportCard: {
    backgroundColor: '#f9fafb',
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reportLabel: {
    fontSize: 15,
    color: '#6b7280',
  },
  reportValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  productReportCard: {
    backgroundColor: '#f9fafb',
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
  },
  productReportName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 6,
  },
  productReportDetails: {
    gap: 4,
  },
  productReportText: {
    fontSize: 14,
    color: '#6b7280',
  },
  categoryReportCard: {
    backgroundColor: '#f9fafb',
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
  },
  categoryReportName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  categoryReportText: {
    fontSize: 14,
    color: '#6b7280',
  },
  modalStyle: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  privateProductInfo: {
    backgroundColor: '#f0f9ff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0ea5e9',
  },
  privateProductText: {
    fontSize: 14,
    color: '#0369a1',
    fontWeight: '600',
    textAlign: 'center',
  },
});
