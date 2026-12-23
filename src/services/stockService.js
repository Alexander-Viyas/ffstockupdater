import { db } from '../firebase';
import { 
  collection, doc, onSnapshot, setDoc, deleteDoc,
  runTransaction, serverTimestamp
} from 'firebase/firestore';


// Fast local image compressor using Canvas — no network upload, instant results
// Resizes to max 600px and compresses to JPEG quality 0.7 (~20-50KB typically)
export const processAndUploadImage = (file) => {
  if (!file) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl); // free memory

      const MAX_SIZE = 600; // max width or height in pixels
      let { width, height } = img;

      // Scale down proportionally if larger than MAX_SIZE
      if (width > height) {
        if (width > MAX_SIZE) { height = Math.round(height * MAX_SIZE / width); width = MAX_SIZE; }
      } else {
        if (height > MAX_SIZE) { width = Math.round(width * MAX_SIZE / height); height = MAX_SIZE; }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      // Compress to JPEG at 70% quality — fast & small enough for Firestore
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
      resolve(compressedDataUrl);
    };

    img.onerror = reject;
    img.src = objectUrl;
  });
};

// --- Products Real-Time Subscriptions & Operations ---
export const subscribeProducts = (onDataChange, onError = () => {}) => {
  try {
    const productsRef = collection(db, 'products');
    return onSnapshot(productsRef, (snapshot) => {
      const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      onDataChange(products);
    }, (error) => {
      console.error('Products snapshot error:', error);
      onError(error);
    });
  } catch (e) {
    console.error('Failed to subscribe to products:', e);
    onError(e);
    return () => {};
  }
};

export const createProductInCloud = async (product) => {
  try {
    const docRef = doc(db, 'products', product.id);
    const productWithMeta = {
      ...product,
      version: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(docRef, productWithMeta);
  } catch (err) {
    console.error('Error creating product in Cloud:', err);
    throw err;
  }
};

export const applyStockDataOperations = (stockData, operations) => {
  const updatedStockData = { ...(stockData || {}) };

  for (const operation of operations) {
    const currentData = updatedStockData[operation.size] || { markers: [] };
    const currentMarkers = Array.isArray(currentData.markers) ? currentData.markers : [];
    let updatedData = currentData;

    switch (operation.type) {
      case 'addMarker':
        if (!currentMarkers.some(marker => marker.id === operation.marker.id)) {
          updatedData = { ...currentData, markers: [...currentMarkers, operation.marker] };
        }
        break;
      case 'adjustMarkerQty':
        updatedData = {
          ...currentData,
          markers: currentMarkers.map(marker => marker.id === operation.markerId
            ? { ...marker, qty: Math.max(0, (marker.qty || 0) + operation.delta) }
            : marker),
        };
        break;
      case 'moveMarker':
        updatedData = {
          ...currentData,
          markers: currentMarkers.map(marker => marker.id === operation.markerId
            ? { ...marker, x: operation.x, y: operation.y }
            : marker),
        };
        break;
      case 'deleteMarker':
        updatedData = {
          ...currentData,
          markers: currentMarkers.filter(marker => marker.id !== operation.markerId),
        };
        break;
      case 'setImage':
        updatedData = { ...currentData, image: operation.image };
        break;
      default:
        throw new Error(`Unknown stock data operation: ${operation.type}`);
    }

    updatedStockData[operation.size] = updatedData;
  }

  return updatedStockData;
};

export const updateProductInCloud = async (productId, patch, expectedVersion) => {
  const docRef = doc(db, 'products', productId);
  
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(docRef);
    if (!snapshot.exists()) {
      throw new Error('PRODUCT_NOT_FOUND');
    }
    
    const data = snapshot.data();
    const currentVersion = data.version || 1;
    const hasSnapshotBasedStockPatch = 'stockDataPatch' in patch || 'stockDataDelete' in patch;
    
    if (hasSnapshotBasedStockPatch && currentVersion !== expectedVersion) {
      throw new Error('VERSION_CONFLICT');
    }
    
    const nextVersion = currentVersion + 1;
    
    let updateData = { version: nextVersion, updatedAt: serverTimestamp() };
    
    for (const key in patch) {
      if (key === 'stockDataPatch') {
        updateData.stockData = {
          ...(data.stockData || {}),
          ...patch.stockDataPatch
        };
      } else if (key === 'stockDataOperations') {
        continue;
      } else if (key === 'stockDataDelete') {
        const currentStockData = { ...(data.stockData || {}) };
        const sizesToDelete = Array.isArray(patch.stockDataDelete) ? patch.stockDataDelete : [patch.stockDataDelete];
        for (const size of sizesToDelete) {
          delete currentStockData[size];
        }
        updateData.stockData = currentStockData;
      } else {
        updateData[key] = patch[key];
      }
    }

    if (patch.stockDataOperations) {
      updateData.stockData = applyStockDataOperations(
        updateData.stockData || data.stockData,
        patch.stockDataOperations,
      );
    }
    
    transaction.update(docRef, updateData);
  });
};

export const deleteProductFromCloud = async (productId) => {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    console.error('Error deleting product from Cloud:', err);
    throw err;
  }
};

// --- Daily Updates Real-Time Subscriptions & Operations ---
export const subscribeDailySections = (onDataChange, onError = () => {}) => {
  try {
    const sectionsRef = collection(db, 'daily_sections');
    return onSnapshot(sectionsRef, (snapshot) => {
      const sections = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      onDataChange(sections);
    }, (error) => {
      console.error('Daily sections snapshot error:', error);
      onError(error);
    });
  } catch (e) {
    console.error('Failed to subscribe to daily sections:', e);
    onError(e);
    return () => {};
  }
};

export const saveDailySectionToCloud = async (section) => {
  try {
    const docRef = doc(db, 'daily_sections', section.id);
    await setDoc(docRef, section, { merge: true });
  } catch (err) {
    console.error('Error saving daily section to Cloud:', err);
    throw err;
  }
};

export const deleteDailySectionFromCloud = async (sectionId) => {
  try {
    await deleteDoc(doc(db, 'daily_sections', sectionId));
  } catch (err) {
    console.error('Error deleting section from Cloud:', err);
    throw err;
  }
};

// --- Settings Operations ---
export const subscribeSettings = (onDataChange, onError = () => {}) => {
  try {
    const settingsDocRef = doc(db, 'app_settings', 'config');
    return onSnapshot(settingsDocRef, (docSnap) => {
      if (docSnap.exists()) {
        onDataChange(docSnap.data());
      }
    }, (error) => {
      console.error('Settings snapshot error:', error);
      onError(error);
    });
  } catch (e) {
    console.error('Failed to subscribe to settings:', e);
    onError(e);
    return () => {};
  }
};

export const saveSettingsToCloud = async (settings) => {
  try {
    const settingsDocRef = doc(db, 'app_settings', 'config');
    await setDoc(settingsDocRef, settings, { merge: true });
  } catch (err) {
    console.error('Error saving settings to Cloud:', err);
    throw err;
  }
};
