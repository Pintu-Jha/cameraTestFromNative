#import <React/RCTViewManager.h>

@interface RCT_EXTERN_MODULE(NativeCameraViewManager, RCTViewManager)

RCT_EXPORT_VIEW_PROPERTY(cameraType, NSString)
RCT_EXPORT_VIEW_PROPERTY(flashMode, NSString)
RCT_EXPORT_VIEW_PROPERTY(photoCaptureTrigger, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(onPhotoCaptured, RCTDirectEventBlock)

@end
