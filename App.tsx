import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NativeCameraView } from './NativeCameraView';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [cameraType, setCameraType] = useState<'back' | 'front'>('back');
  const [flashMode, setFlashMode] = useState<'off' | 'on' | 'auto'>('off');
  const [photoCaptureTrigger, setPhotoCaptureTrigger] = useState<number>(0);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);

  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission Required',
            message: 'This app needs access to your camera to show preview and take photos.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        setHasPermission(granted === PermissionsAndroid.RESULTS.GRANTED);
      } catch (err) {
        console.warn(err);
        setHasPermission(false);
      }
    } else {
      // iOS permissions are handled dynamically on native initialization,
      // but we assume true here for the JS lifecycle.
      setHasPermission(true);
    }
  };

  const handleCapture = () => {
    if (isCapturing) return;
    setIsCapturing(true);
    setPhotoCaptureTrigger((prev) => prev + 1);
    // Safety timeout: always clear the overlay after 3s even if native fails silently
    setTimeout(() => setIsCapturing(false), 3000);
  };

  const handlePhotoCaptured = (event: any) => {
    const { uri, error } = event.nativeEvent;
    if (error) {
      console.warn('Photo capture error:', error);
    } else if (uri) {
      setCapturedPhotoUri(uri);
    }
    // Always clear the shutter overlay
    setTimeout(() => setIsCapturing(false), 150);
  };

  const toggleCameraType = () => {
    setCameraType((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const cycleFlashMode = () => {
    setFlashMode((prev) => {
      if (prev === 'off') return 'on';
      if (prev === 'on') return 'auto';
      return 'off';
    });
  };

  if (hasPermission === null) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.statusText}>Checking permissions...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Camera permission was denied.</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={checkPermissions}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <NativeCameraView
        style={StyleSheet.absoluteFill}
        cameraType={cameraType}
        flashMode={flashMode}
        photoCaptureTrigger={photoCaptureTrigger}
        onPhotoCaptured={handlePhotoCaptured}
      />

      {/* Shutter Flash Animation Overlay */}
      {isCapturing && <View style={styles.shutterFlash} />}

      {/* Camera UI Overlay */}
      <SafeAreaView style={styles.overlay}>
        {/* Top Action Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.iconButton} onPress={cycleFlashMode}>
            <Text style={styles.emojiText}>
              {flashMode === 'on' ? '⚡️ ON' : flashMode === 'auto' ? '⚡️ AUTO' : '🔇 OFF'}
            </Text>
          </TouchableOpacity>
          <View style={styles.hudContainer}>
            <Text style={styles.hudText}>
              {cameraType.toUpperCase()} CAMERA
            </Text>
          </View>
        </View>

        {/* Bottom Control Bar */}
        <View style={styles.bottomBar}>
          {/* Flip Camera */}
          <TouchableOpacity style={styles.controlButton} onPress={toggleCameraType}>
            <Text style={styles.controlEmoji}>🔄</Text>
          </TouchableOpacity>

          {/* Shutter Button */}
          <TouchableOpacity style={styles.shutterContainer} onPress={handleCapture} activeOpacity={0.8}>
            <View style={styles.shutterOuterRing}>
              <View style={styles.shutterInnerCircle} />
            </View>
          </TouchableOpacity>

          {/* Photo Gallery Thumbnail */}
          <TouchableOpacity
            style={styles.thumbnailContainer}
            onPress={() => capturedPhotoUri && setShowPreviewModal(true)}
            disabled={!capturedPhotoUri}
          >
            {capturedPhotoUri ? (
              <Image source={{ uri: capturedPhotoUri }} style={styles.thumbnail} />
            ) : (
              <View style={styles.thumbnailPlaceholder}>
                <Text style={styles.placeholderEmoji}>🖼️</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Full-Screen Captured Photo Viewer Modal */}
      <Modal visible={showPreviewModal} transparent={true} animationType="fade">
        <View style={styles.modalContainer}>
          <SafeAreaView style={styles.modalHeader}>
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowPreviewModal(false)}>
              <Text style={styles.closeButtonText}>✕ Close</Text>
            </TouchableOpacity>
          </SafeAreaView>

          {capturedPhotoUri && (
            <Image source={{ uri: capturedPhotoUri }} style={styles.fullImage} resizeMode="contain" />
          )}

          <View style={styles.modalFooter}>
            <Text style={styles.imagePathText} numberOfLines={1}>
              Saved to: {capturedPhotoUri?.split('/').pop()}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  centered: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  statusText: {
    color: '#aaa',
    marginTop: 10,
    fontSize: 16,
  },
  errorText: {
    color: '#ff4d4d',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  permissionButton: {
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
  },
  permissionButtonText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 16,
  },
  shutterFlash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#fff',
    opacity: 0.8,
    zIndex: 99,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  iconButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  emojiText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  hudContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  hudText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1.5,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: Platform.OS === 'ios' ? 20 : 30,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    paddingTop: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  controlEmoji: {
    fontSize: 22,
    color: '#fff',
  },
  shutterContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterOuterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 3,
  },
  shutterInnerCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#fff',
  },
  thumbnailContainer: {
    width: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#fff',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderEmoji: {
    fontSize: 24,
    opacity: 0.5,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 10,
    zIndex: 20,
  },
  closeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  fullImage: {
    flex: 1,
    width: '100%',
  },
  modalFooter: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  imagePathText: {
    color: '#aaa',
    fontSize: 12,
  },
});

export default App;
