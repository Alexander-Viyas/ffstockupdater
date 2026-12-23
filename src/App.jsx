import React, { useState, useRef, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Package, PlusSquare, Calendar, Settings as SettingsIcon, Upload, Check, Plus, Minus, Trash2, Image as ImageIcon, ChevronRight, Menu, X, Search, SlidersHorizontal
} from 'lucide-react';

// --- Reusable Ticker Interface ---
function TickerInterface({ image, markers, setMarkers, onSave, title, markerStyle, saving = false }) {
  const imageRef = useRef(null);

  const [history, setHistory] = useState([markers]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [draggingId, setDraggingId] = useState(null);
  const markersBeforeDrag = useRef(null);
  const draggingMarkerRef = useRef(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const didDrag = useRef(false);

  const pushHistory = (newMarkers, operation) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newMarkers);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setMarkers(newMarkers, operation);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setMarkers(history[newIndex]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setMarkers(history[newIndex]);
    }
  };

  const getClampedPosition = (clientX, clientY, markerSize) => {
    const rect = imageRef.current.getBoundingClientRect();
    const halfWidth = Math.min(markerSize.width / 2, rect.width / 2);
    const halfHeight = Math.min(markerSize.height / 2, rect.height / 2);
    const x = Math.max(halfWidth, Math.min(rect.width - halfWidth, clientX - rect.left));
    const y = Math.max(halfHeight, Math.min(rect.height - halfHeight, clientY - rect.top));
    return { x: (x / rect.width) * 100, y: (y / rect.height) * 100 };
  };

  const handleImageClick = (e) => {
    if (e.target.closest('.marker')) return;
    if (!imageRef.current) return;
    if (didDrag.current) {
      didDrag.current = false;
      return;
    }

    const isCounter = markerStyle === 'numbers' || markerStyle === 'alphabets';
    const position = getClampedPosition(e.clientX, e.clientY, {
      width: isCounter ? 80 : 28,
      height: isCounter ? 44 : 28,
    });

    const areaNumber = markers.length + 1;
    const marker = { id: uuidv4(), name: `Area ${areaNumber}`, qty: 1, ...position };
    pushHistory([...markers, marker], { type: 'addMarker', marker });
  };

  const handleIncrement = (id, e) => {
    if (e) e.stopPropagation();
    pushHistory(
      markers.map(m => m.id === id ? { ...m, qty: m.qty + 1 } : m),
      { type: 'adjustMarkerQty', markerId: id, delta: 1 },
    );
  };

  const handleDecrement = (id, e) => {
    if (e) e.stopPropagation();
    if (!markers.some(marker => marker.id === id && marker.qty > 0)) return;
    pushHistory(
      markers.map(m => m.id === id && m.qty > 0 ? { ...m, qty: m.qty - 1 } : m),
      { type: 'adjustMarkerQty', markerId: id, delta: -1 },
    );
  };

  const handleDelete = (id) => {
    pushHistory(markers.filter(m => m.id !== id), { type: 'deleteMarker', markerId: id });
  };

  // --- Manual Drag Handlers ---
  const handleMarkerPointerDown = (e, markerId) => {
    e.stopPropagation();
    e.preventDefault();
    const markerRect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingMarkerRef.current = e.currentTarget;
    dragOffset.current = {
      x: e.clientX - (markerRect.left + markerRect.width / 2),
      y: e.clientY - (markerRect.top + markerRect.height / 2),
    };
    didDrag.current = false;
    setDraggingId(markerId);
    markersBeforeDrag.current = markers;
  };

  const handleMarkerPointerMove = (e) => {
    if (!draggingId || !imageRef.current) return;
    e.preventDefault();
    const markerRect = draggingMarkerRef.current?.getBoundingClientRect();
    const position = getClampedPosition(
      e.clientX - dragOffset.current.x,
      e.clientY - dragOffset.current.y,
      markerRect || { width: 28, height: 28 },
    );
    didDrag.current = true;
    // Update position directly (no history push during drag for performance)
    setMarkers(
      markers.map(m => m.id === draggingId ? { ...m, ...position } : m),
      { type: 'moveMarker', markerId: draggingId, ...position },
    );
  };

  const handleMarkerPointerUp = (e) => {
    if (!draggingId) return;
    e.stopPropagation();
    // Push to history so undo/redo works
    const before = markersBeforeDrag.current;
    const after = markers;
    // Only push history if position actually changed
    if (before && JSON.stringify(before) !== JSON.stringify(after)) {
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push(after);
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
    }
    setDraggingId(null);
    draggingMarkerRef.current = null;
    markersBeforeDrag.current = null;
    if (didDrag.current) {
      window.setTimeout(() => {
        didDrag.current = false;
      }, 0);
    }
  };

  const total = markers.reduce((sum, m) => sum + m.qty, 0);

  return (
    <div className="ticker-workspace">
      <div className="image-area">
        {!image ? (
          <div style={{ color: 'var(--text-muted)' }}>No image provided</div>
        ) : (
          <div
            ref={imageRef}
            className="image-wrapper"
            onClick={handleImageClick}
            onPointerMove={handleMarkerPointerMove}
            onPointerUp={handleMarkerPointerUp}
            onPointerCancel={handleMarkerPointerUp}
            style={{ position: 'relative', display: 'inline-block', lineHeight: 0, cursor: draggingId ? 'grabbing' : 'crosshair', overflow: 'hidden' }}
          >
            <img
              src={image}
              alt="Group"
              draggable="false"
              style={{ display: 'block', maxWidth: '100%', maxHeight: '100%', userSelect: 'none', pointerEvents: 'none' }}
            />
            <AnimatePresence>
              {markers.map((marker, index) => {
                const useAlphabets = markerStyle === 'numbers' || markerStyle === 'alphabets';
                const displayName = useAlphabets ? `Area ${String.fromCharCode(65 + index)}` : marker.name;
                const letter = String.fromCharCode(65 + index);
                
                return (
                <motion.div
                  key={marker.id}
                  initial={{ scale: 0 }}
                  animate={{ scale: draggingId === marker.id ? 1.1 : 1 }}
                  exit={{ scale: 0 }}
                  className="marker"
                  style={{
                    left: `${marker.x}%`,
                    top: `${marker.y}%`,
                    cursor: draggingId === marker.id ? 'grabbing' : 'grab',
                    touchAction: 'none',
                  }}
                  onPointerDown={(e) => handleMarkerPointerDown(e, marker.id)}
                >
                  {markerStyle === 'numbers' || markerStyle === 'alphabets' ? (
                    <div
                      className="marker-pin marker-pin--counter"
                      style={{ flexDirection: 'column', height: 'auto', padding: '4px 6px', borderRadius: '16px', minWidth: '40px' }}
                    >
                      <div style={{ fontWeight: 'bold', fontSize: '12px', lineHeight: '1', marginBottom: '2px' }}>
                        {letter}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <button
                          className="marker-mini-btn"
                          onClick={(e) => handleDecrement(marker.id, e)}
                          title="Decrease"
                        >−</button>
                        <span className="marker-count" style={{ fontSize: '0.85rem', margin: '0 4px' }}>{marker.qty}</span>
                        <button
                          className="marker-mini-btn"
                          onClick={(e) => handleIncrement(marker.id, e)}
                          title="Increase"
                        >+</button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="marker-pin"
                      onClick={(e) => handleIncrement(marker.id, e)}
                      title="Click to add +1"
                    >
                      <Check size={20} />
                    </div>
                  )}
                  <div className="marker-tooltip">
                    {displayName} • Qty: {marker.qty}
                  </div>
                </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="side-panel">
        <div className="panel-header">
          <span>{title || 'Areas'}</span>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={handleUndo} disabled={historyIndex === 0}>Undo</button>
            <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={handleRedo} disabled={historyIndex === history.length - 1}>Redo</button>
            <span className="badge">Total: {total}</span>
          </div>
        </div>
        <div className="panel-body">
          {markers.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: '20px' }}>
              <p>Click on the image to mark an area.</p>
            </div>
          ) : (
            markers.map((marker, index) => {
              const useAlphabets = markerStyle === 'numbers' || markerStyle === 'alphabets';
              const displayName = useAlphabets ? `Area ${String.fromCharCode(65 + index)}` : marker.name;
              return (
              <div key={marker.id} className="variant-item">
                <div className="variant-info">
                  <span className="variant-name">{displayName}</span>
                </div>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    className="qty-btn"
                    onClick={() => handleDecrement(marker.id)}
                    title="Decrease"
                  ><Minus size={12}/></button>
                  <span className="qty-count">{marker.qty}</span>
                  <button
                    className="qty-btn"
                    onClick={(e) => handleIncrement(marker.id, e)}
                    title="Increase"
                  ><Plus size={12}/></button>
                  <button
                    onClick={() => handleDelete(marker.id)}
                    style={{ color: 'var(--danger)', border: 'none', background: 'none', cursor: 'pointer', marginLeft: '8px', display: 'flex', alignItems: 'center' }}
                  >
                    <Trash2 size={15}/>
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>
        <div style={{ padding: '20px', borderTop: '1px solid var(--border)' }}>
          <button className="btn btn-primary" style={{ width: '100%' }} onClick={onSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Pages ---

// 1. Dashboard / Products List
function ProductsList({ products, settings, deleteProduct }) {
  const navigate = useNavigate();
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterSize, setFilterSize] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Collect all unique sizes across all products for the size filter
  const allSizes = [...new Set(products.flatMap(p => p.sizesList || []))].sort();
  const allTypes = [...new Set(products.map(p => p.type).filter(Boolean))].sort();

  const filtered = products.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || p.name.toLowerCase().includes(q);
    const matchesType = !filterType || p.type === filterType;
    const matchesSize = !filterSize || (p.sizesList || []).includes(filterSize);
    return matchesSearch && matchesType && matchesSize;
  });

  const activeFilterCount = [filterType, filterSize].filter(Boolean).length;

  const clearFilters = () => { setFilterType(''); setFilterSize(''); setSearchQuery(''); };

  return (
    <div className="page-body">
      {/* Header row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
        <h2>All Products</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className="btn btn-outline"
            style={{ color: isDeleteMode ? 'var(--text)' : 'var(--danger)', borderColor: isDeleteMode ? 'var(--border)' : 'var(--danger)' }}
            onClick={() => setIsDeleteMode(!isDeleteMode)}
          >
            {isDeleteMode ? 'Done' : <><Trash2 size={16}/> Delete</>}
          </button>
          <Link to="/add-product" className="btn btn-primary"><Plus size={18}/> Add Product</Link>
        </div>
      </div>

      {/* Search + Filter bar */}
      <div className="search-filter-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search products by name..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="search-clear" onClick={() => setSearchQuery('')}>
              <X size={14}/>
            </button>
          )}
        </div>
        <button
          className={`btn btn-outline filter-toggle-btn ${showFilters ? 'active' : ''}`}
          onClick={() => setShowFilters(v => !v)}
        >
          <SlidersHorizontal size={16}/>
          Filters
          {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
        </button>
      </div>

      {/* Collapsible filter panel */}
      {showFilters && (
        <div className="filter-panel">
          <div className="filter-group">
            <label className="filter-label">Product Type</label>
            <select
              className="filter-select"
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
            >
              <option value="">All Types</option>
              {allTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Size</label>
            <select
              className="filter-select"
              value={filterSize}
              onChange={e => setFilterSize(e.target.value)}
            >
              <option value="">All Sizes</option>
              {allSizes.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {activeFilterCount > 0 && (
            <button className="btn btn-outline" style={{ alignSelf: 'flex-end', fontSize: '0.85rem', padding: '6px 12px' }} onClick={clearFilters}>
              Clear All
            </button>
          )}
        </div>
      )}

      {/* Active filter chips */}
      {(filterType || filterSize) && (
        <div className="filter-chips">
          {filterType && (
            <span className="filter-chip">
              Type: {filterType}
              <button onClick={() => setFilterType('')}><X size={12}/></button>
            </span>
          )}
          {filterSize && (
            <span className="filter-chip">
              Size: {filterSize}
              <button onClick={() => setFilterSize('')}><X size={12}/></button>
            </span>
          )}
        </div>
      )}

      {/* Results info */}
      {(searchQuery || filterType || filterSize) && (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
          {filtered.length} result{filtered.length !== 1 ? 's' : ''} found
        </p>
      )}

      <div className="grid-3">
        {filtered.map(p => {
          const totalStock = (p.sizesList || []).reduce((sum, size) => {
            const markers = p.stockData?.[size]?.markers || [];
            return sum + markers.reduce((acc, m) => acc + m.qty, 0);
          }, 0);

          return (
            <div key={p.id} className="card card-clickable" style={{ position: 'relative' }} onClick={() => navigate(`/product/${p.id}`)}>
              {isDeleteMode && (
                <button
                  className="btn"
                  style={{ position: 'absolute', top: '10px', right: '10px', background: 'white', color: 'var(--danger)', padding: '8px', borderRadius: '50%', zIndex: 10, boxShadow: 'var(--shadow)', border: '1px solid var(--danger)' }}
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    if (window.confirm("Are you sure you want to completely delete this product?")) {
                      deleteProduct(p.id); 
                    }
                  }}
                >
                  <Trash2 size={18} />
                </button>
              )}
              {p.image ? (
                <img src={p.image} alt={p.name} className="product-thumbnail" />
              ) : (
                <div className="product-thumbnail">
                  <ImageIcon size={48} opacity={0.5} />
                </div>
              )}
              <h3 style={{ marginBottom: '10px' }}>{p.name}</h3>
              {p.type && <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '4px' }}>Type: {p.type}</p>}
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sizes: {p.sizes}</p>
              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge">{totalStock} in stock</span>
                <span style={{ color: 'var(--accent)' }}><ChevronRight size={20}/></span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
            <Search size={36} style={{ opacity: 0.3, marginBottom: '12px' }} />
            <p style={{ fontWeight: 500 }}>{products.length === 0 ? 'No products yet. Add a new product to get started.' : 'No products match your search or filters.'}</p>
            {(searchQuery || filterType || filterSize) && products.length > 0 && (
              <button className="btn btn-outline" style={{ marginTop: '12px', fontSize: '0.85rem' }} onClick={clearFilters}>Clear Filters</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Cloud Data & Storage Integration ---
import { 
  subscribeProducts, createProductInCloud, updateProductInCloud, deleteProductFromCloud,
  subscribeDailySections, saveDailySectionToCloud, deleteDailySectionFromCloud,
  subscribeSettings, saveSettingsToCloud, processAndUploadImage, applyStockDataOperations
} from './services/stockService';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';

// 2. Add New Product
function AddProduct({ onAdd, settings }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [type, setType] = useState(settings.productTypes[0] || 'Joggers');
  const [sizes, setSizes] = useState('');
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleImage = async (e) => {
    if (e.target.files[0]) {
      setUploading(true);
      try {
        const cloudUrl = await processAndUploadImage(e.target.files[0]);
        setImage(cloudUrl);
      } catch (err) {
        console.error("Image upload failed:", err);
      } finally {
        setUploading(false);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const sizesList = sizes.split(',').map(s => s.trim()).filter(s => s.length > 0);
    if (sizesList.length === 0) sizesList.push('Default');

    onAdd({
      id: uuidv4(),
      name,
      type,
      sizes: sizesList.join(', '),
      sizesList,
      image,
      stockData: {}
    });
    navigate('/');
  };

  return (
    <div className="page-body">
      <h2>Add New Product</h2>
      <br/>
      <div className="card" style={{ maxWidth: '600px' }}>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Product Name</label>
            <input type="text" className="form-control" required value={name} onChange={e => setName(e.target.value)}/>
          </div>
          <div className="form-group">
            <label>Product Type</label>
            <select className="form-control" value={type} onChange={e => setType(e.target.value)}>
              {settings.productTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>Manage product types in Settings.</p>
          </div>
          <div className="form-group">
            <label>Available Sizes (comma separated)</label>
            <input type="text" className="form-control" required value={sizes} onChange={e => setSizes(e.target.value)} placeholder="e.g. S, M, L, XL"/>
          </div>
          <div className="form-group">
            <label>Base Group Picture (Optional)</label>
            {uploading ? (
              <p style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>Uploading picture to cloud...</p>
            ) : image ? (
              <img src={image} alt="preview" style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: '8px', display: 'block', marginBottom: '10px' }}/>
            ) : (
              <input type="file" className="form-control" accept="image/*" onChange={handleImage} />
            )}
          </div>
          <button type="submit" className="btn btn-primary" disabled={uploading}>Save Product</button>
        </form>
      </div>
    </div>
  );
}

// 3. Product Update Section
function ProductUpdate({ products, updateProduct, saveProduct, settings, deleteProduct }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = products.find(p => p.id === id);
  const fileRef = useRef(null);
  const mainImgRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [savingStock, setSavingStock] = useState(false);
  const [activeTab, setActiveTab] = useState(product?.sizesList?.[0] || 'Default');

  if (!product) return <div className="page-body">Product not found.</div>;

  // Helper to get active stock data
  const currentData = product.stockData?.[activeTab] || { markers: [], image: product.image };

  const handleSaveData = (newData, operation) => {
    if (operation) {
      updateProduct(id, {
        stockDataOperations: [{ ...operation, size: activeTab }],
      });
      return;
    }

    updateProduct(id, {
      stockDataPatch: {
        [activeTab]: newData
      }
    });
  };

  const handleDeleteProduct = () => {
    if (window.confirm("Are you sure you want to completely delete this product?")) {
      deleteProduct(id);
      navigate('/');
    }
  };

  const handleDeleteSize = (sizeToDelete, e) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete size "${sizeToDelete}"?`)) {
      const newSizesList = product.sizesList.filter(s => s !== sizeToDelete);
      updateProduct(id, { sizesList: newSizesList, sizes: newSizesList.join(', '), stockDataDelete: sizeToDelete });
      if (activeTab === sizeToDelete) setActiveTab(newSizesList[0] || 'Default');
    }
  };

  const handleDeleteColour = (colourToDelete) => {
    if (window.confirm(`Remove colour "${colourToDelete}"?`)) {
      const newColoursList = product.coloursList.filter(c => c !== colourToDelete);
      updateProduct(id, { coloursList: newColoursList, colours: newColoursList.join(', ') });
    }
  };

  const handleSaveClick = async () => {
    setSavingStock(true);
    try {
      const saved = await saveProduct(id);
      if (saved) {
        alert(`Stock changes for ${activeTab} were saved to the cloud and will sync to other devices.`);
      }
    } catch (err) {
      alert("Failed to confirm the cloud save: " + err.message);
    } finally {
      setSavingStock(false);
    }
  };

  // Size-specific image upload
  const handleImgUpload = async (e) => {
    if (e.target.files[0]) {
      setUploading(true);
      try {
        const cloudUrl = await processAndUploadImage(e.target.files[0]);
        handleSaveData({ ...currentData, image: cloudUrl }, { type: 'setImage', image: cloudUrl });
      } catch (err) { console.error("Upload failed:", err); }
      finally { setUploading(false); }
    }
  };

  const handleRemoveImage = () => {
    if (window.confirm("Remove this size-specific image?")) {
      handleSaveData({ ...currentData, image: null }, { type: 'setImage', image: null });
    }
  };

  // Main product cover image upload
  const handleMainImgUpload = async (e) => {
    if (e.target.files[0]) {
      setUploadingMain(true);
      try {
        const cloudUrl = await processAndUploadImage(e.target.files[0]);
        updateProduct(id, { image: cloudUrl });
      } catch (err) { console.error("Upload failed:", err); }
      finally { setUploadingMain(false); }
    }
  };

  const handleRemoveMainImage = () => {
    if (window.confirm("Remove the product cover image?")) {
      updateProduct(id, { image: null });
    }
  };

  return (
    <div className="page-body" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <span style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => navigate('/')}>Products</span>
            <ChevronRight size={16}/>
            {product.name}
          </h2>
          <p style={{ color: 'var(--text-muted)' }}>Manage stock, sizes, colours and images for this product.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-outline" onClick={() => {
            const newName = window.prompt("Edit Product Name:", product.name);
            if (newName && newName.trim()) {
              updateProduct(id, { name: newName.trim() });
            }
          }}>
            Edit Name
          </button>
          <button className="btn btn-outline" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }} onClick={handleDeleteProduct}>
            <Trash2 size={16}/> Delete
          </button>
        </div>
      </div>

      {/* Main Cover Image Section */}
      <div className="card" style={{ marginBottom: '20px', padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontWeight: 600 }}>Product Cover Image</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input type="file" ref={mainImgRef} style={{ display: 'none' }} accept="image/*" onChange={handleMainImgUpload} />
            {uploadingMain ? (
              <span style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>Uploading...</span>
            ) : product.image ? (
              <>
                <button className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={() => mainImgRef.current?.click()}><ImageIcon size={14}/> Change</button>
                <button className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.85rem', color: 'var(--danger)', borderColor: 'var(--danger)' }} onClick={handleRemoveMainImage}><Trash2 size={14}/> Remove</button>
              </>
            ) : (
              <button className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={() => mainImgRef.current?.click()}><Upload size={14}/> Upload Cover</button>
            )}
          </div>
        </div>
        {product.image && (
          <img src={product.image} alt={product.name} style={{ width: '100%', maxHeight: '160px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)' }} />
        )}
        {!product.image && (
          <div style={{ height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '8px', border: '1px dashed var(--border)' }}>
            No cover image
          </div>
        )}
      </div>



      {/* Size Tabs */}
      <div className="tabs" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        {(product.sizesList || ['Default']).map(size => (
          <div
            key={size}
            className={`tab-item ${activeTab === size ? 'active' : ''}`}
            onClick={() => setActiveTab(size)}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            Size: {size}
            <button
              style={{ background: 'none', border: 'none', color: activeTab === size ? 'white' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}
              onClick={(e) => handleDeleteSize(size, e)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
        <button 
          className="btn btn-outline" 
          style={{ padding: '4px 8px', fontSize: '0.85rem', marginLeft: '10px' }} 
          onClick={() => {
            const newSize = window.prompt("Enter new size (e.g., XL):");
            if (newSize && newSize.trim() && !(product.sizesList || []).includes(newSize.trim())) {
              const newSizesList = [...(product.sizesList || []), newSize.trim()];
              updateProduct(id, { sizesList: newSizesList, sizes: newSizesList.join(', ') });
              setActiveTab(newSize.trim());
            } else if (newSize && (product.sizesList || []).includes(newSize.trim())) {
              alert("Size already exists.");
            }
          }}
        >
          <Plus size={14} style={{ marginRight: '4px' }}/> Add Size
        </button>
      </div>

      {/* Size-specific image controls */}
      <div style={{ marginBottom: '10px', display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
        <input type="file" ref={fileRef} style={{ display: 'none' }} accept="image/*" onChange={handleImgUpload} />
        {uploading ? (
          <span style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>Uploading image...</span>
        ) : !currentData.image ? (
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload size={16}/> Upload Size Image</button>
        ) : (
          <>
            <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><ImageIcon size={16}/> Change Image</button>
            <button className="btn btn-outline" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }} onClick={handleRemoveImage}><Trash2 size={16}/> Remove Image</button>
          </>
        )}
      </div>

      <TickerInterface
        key={activeTab}
        image={currentData.image}
        markers={currentData.markers || []}
        setMarkers={(m, operation) => handleSaveData({ ...currentData, markers: m }, operation)}
        onSave={handleSaveClick}
        saving={savingStock}
        title={`${activeTab} Areas`}
        markerStyle={settings.markerStyle}
      />
    </div>
  );
}

// 4. Daily Updates (List)
function DailyUpdatesList({ sections, addSection }) {
  const navigate = useNavigate();
  const [newTitle, setNewTitle] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if(!newTitle.trim()) return;
    addSection(newTitle);
    setNewTitle('');
  };

  return (
    <div className="page-body">
      <h2>Daily Updates</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>Manage your daily stock check sections here.</p>
      
      <div className="card" style={{ marginBottom: '30px', maxWidth: '600px' }}>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: '10px' }}>
          <input 
            type="text" 
            className="form-control" 
            placeholder="New section name (e.g. XXL Polos)..." 
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">Add Section</button>
        </form>
      </div>

      <div className="grid-3">
        {sections.map(section => (
          <div key={section.id} className="card card-clickable" onClick={() => navigate(`/daily-updates/${section.id}`)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.2rem' }}>{section.title}</h3>
              <ChevronRight size={20} color="var(--accent)" />
            </div>
            <p style={{ color: 'var(--text-muted)', marginTop: '10px' }}>
              {section.markers?.length || 0} variants logged
            </p>
          </div>
        ))}
      </div>
      {sections.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No daily updates added yet.</p>}
    </div>
  );
}

// 5. Daily Update Subpage (Detail)
function DailyUpdateDetail({ sections, updateSection, settings }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const section = sections.find(s => s.id === id);
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  if (!section) return <div className="page-body">Section not found.</div>;

  const handleSave = () => {
    alert(`Saved daily update for ${section.title} to central cloud!`);
    navigate('/daily-updates');
  };

  const handleImgUpload = async (e) => {
    if (e.target.files[0]) {
      setUploading(true);
      try {
        const cloudUrl = await processAndUploadImage(e.target.files[0]);
        updateSection(id, { image: cloudUrl });
      } catch (err) {
        console.error("Cloud image upload failed:", err);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <div className="page-body" style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => navigate('/daily-updates')}>Daily Updates</span> 
            <ChevronRight size={16}/> 
            {section.title}
          </h2>
        </div>
        {uploading ? (
          <span style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>Uploading image...</span>
        ) : !section.image && (
          <div>
            <input type="file" ref={fileRef} style={{ display: 'none' }} accept="image/*" onChange={handleImgUpload} />
            <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload size={16}/> Upload Image</button>
          </div>
        )}
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <TickerInterface
          image={section.image}
          markers={section.markers || []}
          setMarkers={(m) => updateSection(id, { markers: m })}
          onSave={handleSave}
          title={section.title}
          markerStyle={settings.markerStyle}
        />
      </div>
    </div>
  );
}

// 6. Settings Page
function SettingsPage({ settings, updateSettings }) {
  const [newType, setNewType] = useState('');

  const handleAddType = (e) => {
    e.preventDefault();
    if(newType.trim() && !settings.productTypes.includes(newType.trim())) {
      updateSettings({ productTypes: [...settings.productTypes, newType.trim()] });
      setNewType('');
    }
  };

  const handleRemoveType = (type) => {
    updateSettings({ productTypes: settings.productTypes.filter(t => t !== type) });
  };

  return (
    <div className="page-body">
      <h2>Settings</h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '30px' }}>Manage application preferences here.</p>
      
      <div className="card" style={{ maxWidth: '600px', marginBottom: '20px' }}>
        <h3 style={{ marginBottom: '20px' }}>Product Types</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '15px' }}>
          Add or remove categories available when adding a new product.
        </p>
        
        <form onSubmit={handleAddType} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
          <input 
            type="text" 
            className="form-control"
            placeholder="New type (e.g. Hoodies)..."
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">Add</button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          {settings.productTypes.map(t => (
            <div key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#f1f5f9', padding: '6px 12px', borderRadius: '20px', fontSize: '0.9rem' }}>
              {t}
              <button onClick={() => handleRemoveType(t)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                <XIcon />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ maxWidth: '600px' }}>
        <h3 style={{ marginBottom: '20px' }}>Visual Settings</h3>
        
        <div className="form-group">
          <label>Marker Display Style</label>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Choose whether to show numbers or visual tick marks on the product images when you click.
          </p>
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'normal' }}>
              <input 
                type="radio" 
                name="markerStyle" 
                value="numbers" 
                checked={settings.markerStyle === 'numbers'}
                onChange={() => updateSettings({ markerStyle: 'numbers' })}
              />
              Alphabet & Number Marks (A 1, B 2...)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'normal' }}>
              <input 
                type="radio" 
                name="markerStyle" 
                value="ticks" 
                checked={settings.markerStyle === 'ticks'}
                onChange={() => updateSettings({ markerStyle: 'ticks' })}
              />
              Tick Marks (✔️)
            </label>
          </div>
        </div>

        <hr style={{ margin: '30px 0', borderColor: 'var(--border)' }} />

        <h3 style={{ marginBottom: '20px' }}>Data Management</h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '15px' }}>Download all your stock information as a CSV file.</p>
        <button className="btn btn-outline" onClick={() => alert('Exporting data... (Demo)')}>Export to CSV</button>
      </div>
    </div>
  );
}

// Simple internal icon for X
const XIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
  </svg>
);

// --- Main App Shell ---
export default function App() {
  const [settings, setSettings] = useState({
    markerStyle: 'ticks',
    productTypes: ['Joggers', 'Polos', 'T-Shirts', 'Shorts', 'Jeans', 'Accessories']
  });

  // Start with empty arrays — Firebase will populate immediately
  const [products, setProducts] = useState([]);
  const [dailySections, setDailySections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cloudErrors, setCloudErrors] = useState({});
  const [navOpen, setNavOpen] = useState(false);

  // Concurrency tracking refs for products
  const deletedProductIds = useRef(new Set());
  const pendingProductPatches = useRef({});
  const pendingProductVersions = useRef({});
  const saveTimers = useRef({});
  const productSaveQueues = useRef({});
  
  const savingDailyIds = useRef(new Set());
  const saveDailyTimers = useRef({});

  const reportCloudError = (key, error) => {
    setCloudErrors(prev => ({ ...prev, [key]: error?.message || String(error) }));
  };
  const clearCloudError = (key) => {
    setCloudErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Real-time Central Cloud Subscriptions
  useEffect(() => {
    let productsLoaded = false;
    let dailyLoaded = false;

    const checkAllLoaded = () => {
      if (productsLoaded && dailyLoaded) setLoading(false);
    };

    const reportSubscriptionError = (key, error) => {
      reportCloudError(key, error);
      if (key === 'products') productsLoaded = true;
      if (key === 'daily updates') dailyLoaded = true;
      checkAllLoaded();
    };

    const unsubProducts = subscribeProducts((cloudProducts) => {
      clearCloudError('products');
      setProducts(prev => {
        if (!cloudProducts) return prev;
        
        const localById = new Map(prev.map(p => [p.id, p]));
        const merged = [];
        const cloudIds = new Set(cloudProducts.map(product => product.id));
        
        for (const cp of cloudProducts) {
          if (deletedProductIds.current.has(cp.id)) continue;
          
          const lp = localById.get(cp.id);
          const hasPendingChanges = pendingProductPatches.current[cp.id] || saveTimers.current[cp.id];
          merged.push(lp && hasPendingChanges ? lp : cp);
        }
        
        // Keep optimistic local products not yet in cloud
        for (const lp of prev) {
          if (!cloudIds.has(lp.id) && !deletedProductIds.current.has(lp.id)) {
            merged.push(lp);
          }
        }
        
        productsLoaded = true;
        checkAllLoaded();
        return merged;
      });
    }, (error) => {
      reportSubscriptionError('products', error);
    });

    const unsubDaily = subscribeDailySections((cloudSections) => {
      clearCloudError('daily updates');
      setDailySections(prev => {
        if (!cloudSections) return prev;
        if (savingDailyIds.current.size === 0) {
          dailyLoaded = true;
          checkAllLoaded();
          return cloudSections;
        }
        const localById = new Map(prev.map(s => [s.id, s]));
        const merged = cloudSections.map(cs => {
          if (savingDailyIds.current.has(cs.id) && localById.has(cs.id)) {
            return localById.get(cs.id);
          }
          return cs;
        });
        for (const ls of prev) {
          if (savingDailyIds.current.has(ls.id) && !cloudSections.find(cs => cs.id === ls.id)) {
            merged.push(ls);
          }
        }
        dailyLoaded = true;
        checkAllLoaded();
        return merged;
      });
    }, (error) => {
      reportSubscriptionError('daily updates', error);
    });

    const unsubSettings = subscribeSettings((cloudSettings) => {
      clearCloudError('settings');
      if (cloudSettings && Object.keys(cloudSettings).length > 0) {
        setSettings(prev => ({ ...prev, ...cloudSettings }));
      }
    }, (error) => {
      reportSubscriptionError('settings', error);
    });

    const timeout = setTimeout(() => setLoading(false), 8000);

    return () => {
      unsubProducts();
      unsubDaily();
      unsubSettings();
      clearTimeout(timeout);
      Object.values(saveTimers.current).forEach(clearTimeout);
      Object.values(saveDailyTimers.current).forEach(clearTimeout);
    };
  }, []);

  const addProduct = async (prod) => {
    const prodWithVersion = { ...prod, version: 1 };
    setProducts(prev => [...prev, prodWithVersion]);
    try {
      await createProductInCloud(prod);
    } catch (err) {
      alert("Failed to create product: " + err.message);
      setProducts(prev => prev.filter(p => p.id !== prod.id));
    }
  };

  const deleteProduct = async (id) => {
    if (window.confirm("Are you sure you want to completely delete this product?")) {
      deletedProductIds.current.add(id);
      const pendingSave = productSaveQueues.current[id];
      
      if (saveTimers.current[id]) clearTimeout(saveTimers.current[id]);
      delete pendingProductPatches.current[id];
      delete pendingProductVersions.current[id];
      
      setProducts(prev => prev.filter(p => p.id !== id));
      
      try {
        if (pendingSave) await pendingSave;
        await deleteProductFromCloud(id);
      } catch (err) {
        alert("Failed to delete product: " + err.message);
        deletedProductIds.current.delete(id);
        
        // Recover from cloud
        const docSnap = await getDoc(doc(db, 'products', id));
        if (docSnap.exists()) {
           setProducts(prev => [...prev, { id: docSnap.id, ...docSnap.data() }]);
        }
      }
    }
  };

  const savePendingProduct = (id) => {
    if (deletedProductIds.current.has(id)) return Promise.resolve(false);

    const patch = pendingProductPatches.current[id];
    if (!patch) return productSaveQueues.current[id] || Promise.resolve(true);

    const expectedVersion = pendingProductVersions.current[id];
    delete pendingProductPatches.current[id];
    delete pendingProductVersions.current[id];

    const previousSave = productSaveQueues.current[id] || Promise.resolve(true);
    const savePromise = previousSave.then(async () => {
      try {
        await updateProductInCloud(id, patch, expectedVersion);
        clearCloudError('product updates');
        return true;
      } catch (err) {
        reportCloudError('product updates', err);
        if (err.message === 'VERSION_CONFLICT' || err.message === 'PRODUCT_NOT_FOUND') {
          alert("This product was changed in another browser/session.\nYour unsaved change was not applied.\nThe latest cloud version has been loaded.");
        } else {
          alert("Failed to save changes: " + err.message);
        }
        try {
          const docSnap = await getDoc(doc(db, 'products', id));
          if (docSnap.exists()) {
            const latestCloud = { id: docSnap.id, ...docSnap.data() };
            setProducts(prev => prev.map(p => p.id === id ? latestCloud : p));
          } else {
            setProducts(prev => prev.filter(p => p.id !== id));
          }
        } catch (reloadError) {
          alert("Could not reload the latest product from cloud: " + reloadError.message);
        }
        return false;
      }
    }).catch(err => {
      reportCloudError('product updates', err);
      alert("Could not process the pending cloud update: " + err.message);
      return false;
    });
    productSaveQueues.current[id] = savePromise;
    savePromise.then(() => {
      if (productSaveQueues.current[id] === savePromise) {
        delete productSaveQueues.current[id];
      }
    });
    return savePromise;
  };

  const debouncedSaveProduct = (id, delay = 500) => {
    if (deletedProductIds.current.has(id)) return;
    if (saveTimers.current[id]) clearTimeout(saveTimers.current[id]);

    saveTimers.current[id] = setTimeout(() => {
      delete saveTimers.current[id];
      savePendingProduct(id);
    }, delay);
  };

  const flushProductUpdates = async (id) => {
    let succeeded = true;
    while (pendingProductPatches.current[id] || saveTimers.current[id] || productSaveQueues.current[id]) {
      if (productSaveQueues.current[id]) {
        const saved = await productSaveQueues.current[id];
        succeeded = saved && succeeded;
        continue;
      }
      if (saveTimers.current[id]) {
        clearTimeout(saveTimers.current[id]);
        delete saveTimers.current[id];
      }
      if (pendingProductPatches.current[id]) {
        const saved = await savePendingProduct(id);
        succeeded = saved && succeeded;
      }
    }
    return succeeded;
  };

  const updateProduct = (id, patch) => {
    if (deletedProductIds.current.has(id)) return;

    setProducts(prev => {
      const target = prev.find(p => p.id === id);
      if (!target) return prev;

      const currentVersion = target.version || 1;

      if (!pendingProductPatches.current[id]) {
        pendingProductPatches.current[id] = {};
        pendingProductVersions.current[id] = currentVersion;
      }
      
      const pPatch = pendingProductPatches.current[id];
      let newP = { ...target };
      newP.version = pendingProductVersions.current[id] + 1;
      const stockDataOperations = [];

      for (const key in patch) {
        if (key === 'stockDataPatch') {
          pPatch.stockDataPatch = {
            ...(pPatch.stockDataPatch || {}),
            ...patch.stockDataPatch
          };
          newP.stockData = {
            ...(newP.stockData || {}),
            ...patch.stockDataPatch
          };
        } else if (key === 'stockDataOperations') {
          const operations = [...(pPatch.stockDataOperations || [])];
          for (const operation of patch.stockDataOperations) {
            if (operation.type === 'moveMarker') {
              let previousMoveIndex = -1;
              for (let index = 0; index < operations.length; index += 1) {
                const previous = operations[index];
                if (previous.type === 'moveMarker'
                  && previous.size === operation.size
                  && previous.markerId === operation.markerId) {
                  previousMoveIndex = index;
                }
              }
              if (previousMoveIndex >= 0) {
                operations[previousMoveIndex] = operation;
              } else {
                operations.push(operation);
              }
            } else {
              operations.push(operation);
            }
          }
          pPatch.stockDataOperations = operations;
          stockDataOperations.push(...patch.stockDataOperations);
        } else if (key === 'stockDataDelete') {
          if (pPatch.stockDataPatch) {
            delete pPatch.stockDataPatch[patch.stockDataDelete];
          }
          if (!pPatch.stockDataDelete) pPatch.stockDataDelete = [];
          if (!Array.isArray(pPatch.stockDataDelete)) pPatch.stockDataDelete = [pPatch.stockDataDelete];
          pPatch.stockDataDelete.push(patch.stockDataDelete);
          
          newP.stockData = { ...newP.stockData };
          delete newP.stockData[patch.stockDataDelete];
        } else {
          pPatch[key] = patch[key];
          newP[key] = patch[key];
        }
      }

      if (stockDataOperations.length > 0) {
        newP.stockData = applyStockDataOperations(newP.stockData, stockDataOperations);
      }

      debouncedSaveProduct(id, patch.stockDataOperations ? 100 : 500);
      return prev.map(p => p.id === id ? newP : p);
    });
  };

  const addDailySection = (title) => {
    const newSection = { id: uuidv4(), title, image: null, markers: [] };
    savingDailyIds.current.add(newSection.id);
    setDailySections(prev => [newSection, ...prev]);
    saveDailySectionToCloud(newSection).then(() => {
      clearCloudError('daily update writes');
    }).catch(err => {
      reportCloudError('daily update writes', err);
      setDailySections(prev => prev.filter(section => section.id !== newSection.id));
    }).finally(() => {
      setTimeout(() => savingDailyIds.current.delete(newSection.id), 1500);
    });
  };

  // Debounced daily section save
  const debouncedSaveDailySection = (section) => {
    const id = section.id;
    savingDailyIds.current.add(id);

    if (saveDailyTimers.current[id]) clearTimeout(saveDailyTimers.current[id]);

    saveDailyTimers.current[id] = setTimeout(() => {
      setDailySections(latest => {
        const latestSection = latest.find(s => s.id === id);
        if (latestSection) {
          saveDailySectionToCloud(latestSection).then(() => {
            clearCloudError('daily update writes');
          }).catch(err => {
            reportCloudError('daily update writes', err);
          }).finally(() => {
            setTimeout(() => savingDailyIds.current.delete(id), 1500);
          });
        } else {
          savingDailyIds.current.delete(id);
        }
        return latest;
      });
      delete saveDailyTimers.current[id];
    }, 500);
  };

  const updateDailySection = (id, data) => {
    setDailySections(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...data } : s);
      const target = updated.find(s => s.id === id);
      if (target) debouncedSaveDailySection(target);
      return updated;
    });
  };

  const updateSettings = (newSettings) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      saveSettingsToCloud(updated).then(() => {
        clearCloudError('settings writes');
      }).catch(err => {
        reportCloudError('settings writes', err);
      });
      return updated;
    });
  };

  return (
    <Router>
      <div className="app-layout">
        {/* Mobile overlay backdrop */}
        {navOpen && (
          <div
            className="nav-overlay"
            onClick={() => setNavOpen(false)}
          />
        )}

        {/* Navigation Sidebar */}
        <nav className={`app-nav${navOpen ? ' nav-open' : ''}`}>
          <div className="nav-brand">
            FashionFusion
            <button className="nav-close-btn" onClick={() => setNavOpen(false)}>
              <X size={20} />
            </button>
          </div>
          <div className="nav-links">
            <NavLink to="/" icon={<Package size={18}/>} onNavigate={() => setNavOpen(false)}>Products List</NavLink>
            <NavLink to="/add-product" icon={<PlusSquare size={18}/>} onNavigate={() => setNavOpen(false)}>Add Product</NavLink>
            <NavLink to="/daily-updates" icon={<Calendar size={18}/>} onNavigate={() => setNavOpen(false)}>Daily Updates</NavLink>
          </div>
          
          <div className="nav-links" style={{ flex: 'none', marginTop: 'auto' }}>
            <NavLink to="/settings" icon={<SettingsIcon size={18}/>} onNavigate={() => setNavOpen(false)}>Settings</NavLink>
          </div>
        </nav>

        {/* Content Area */}
        <main className="app-content">
          {/* Mobile Top Bar */}
          <div className="mobile-topbar">
            <button className="hamburger-btn" onClick={() => setNavOpen(true)}>
              <Menu size={22} />
            </button>
            <span className="mobile-brand">FashionFusion</span>
          </div>
          {Object.keys(cloudErrors).length > 0 && (
            <div role="alert" style={{ padding: '12px 20px', background: '#fef2f2', color: '#b91c1c', borderBottom: '1px solid #fecaca' }}>
              <strong>Cloud sync problem:</strong> {Object.values(cloudErrors).join(' | ')}. Changes may not be saved.
            </div>
          )}
          {loading ? (
            <div style={{
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              height: '100%', gap: '16px', color: 'var(--text-muted)'
            }}>
              <div style={{
                width: '40px', height: '40px',
                border: '3px solid var(--border)',
                borderTopColor: 'var(--accent)',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite'
              }} />
              <p style={{ fontWeight: 500 }}>Syncing data from cloud...</p>
            </div>
          ) : (
            <Routes>
              <Route path="/" element={<ProductsList products={products} settings={settings} deleteProduct={deleteProduct} />} />
              <Route path="/add-product" element={<AddProduct onAdd={addProduct} settings={settings} />} />
              <Route path="/product/:id" element={<ProductUpdate products={products} updateProduct={updateProduct} saveProduct={flushProductUpdates} settings={settings} deleteProduct={deleteProduct} />} />
              
              <Route path="/daily-updates" element={<DailyUpdatesList sections={dailySections} addSection={addDailySection} />} />
              <Route path="/daily-updates/:id" element={<DailyUpdateDetail sections={dailySections} updateSection={updateDailySection} settings={settings} />} />
              
              <Route path="/settings" element={<SettingsPage settings={settings} updateSettings={updateSettings} />} />
            </Routes>
          )}
        </main>
      </div>
    </Router>
  );
}

function NavLink({ to, icon, children, onNavigate }) {
  const location = useLocation();
  const isActive = location.pathname === to || (to === '/' && location.pathname.startsWith('/product/')) || (to === '/daily-updates' && location.pathname.startsWith('/daily-updates/'));
  return (
    <Link to={to} className={`nav-link ${isActive ? 'active' : ''}`} onClick={onNavigate}>
      {icon} {children}
    </Link>
  );
}

