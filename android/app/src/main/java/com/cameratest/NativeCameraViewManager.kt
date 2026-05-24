package com.cameratest

import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

class NativeCameraViewManager : SimpleViewManager<NativeCameraView>() {

    override fun getName(): String {
        return "NativeCameraView"
    }

    override fun createViewInstance(reactContext: ThemedReactContext): NativeCameraView {
        return NativeCameraView(reactContext)
    }

    @ReactProp(name = "cameraType")
    fun setCameraType(view: NativeCameraView, cameraType: String) {
        view.setCameraType(cameraType)
    }

    @ReactProp(name = "flashMode")
    fun setFlashMode(view: NativeCameraView, flashMode: String) {
        view.setFlashMode(flashMode)
    }

    @ReactProp(name = "photoCaptureTrigger")
    fun setPhotoCaptureTrigger(view: NativeCameraView, trigger: Int) {
        view.setPhotoCaptureTrigger(trigger)
    }

    override fun getExportedCustomDirectEventTypeConstants(): Map<String, Any>? {
        return MapBuilder.of(
            "onPhotoCaptured",
            MapBuilder.of("registrationName", "onPhotoCaptured")
        )
    }
}
