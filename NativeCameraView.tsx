import React from 'react';
import { requireNativeComponent, ViewProps } from 'react-native';

export interface PhotoCapturedEvent {
  nativeEvent: {
    uri: string;
  };
}

export interface NativeCameraViewProps extends ViewProps {
  cameraType?: 'back' | 'front';
  flashMode?: 'on' | 'off' | 'auto';
  photoCaptureTrigger?: number;
  onPhotoCaptured?: (event: PhotoCapturedEvent) => void;
}

// Ensure the native name matches the View Manager registration name
const RCTNativeCameraView = requireNativeComponent<NativeCameraViewProps>('NativeCameraView');

export const NativeCameraView: React.FC<NativeCameraViewProps> = (props) => {
  return <RCTNativeCameraView {...props} />;
};
