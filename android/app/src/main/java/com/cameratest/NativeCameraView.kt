package com.cameratest

import android.content.Context
import android.net.Uri
import android.util.Log
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.events.RCTEventEmitter
import java.io.File
import java.util.UUID

class NativeCameraView(context: Context) : FrameLayout(context) {

    private val previewView: PreviewView = PreviewView(context)
    private var cameraProvider: ProcessCameraProvider? = null
    private var imageCapture: ImageCapture? = null

    // Properties
    private var cameraType: String = "back"
    private var flashMode: String = "off"
    private var photoCaptureTrigger: Int = 0

    init {
        previewView.layoutParams = LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        previewView.implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        addView(previewView)
    }

    // ───────────────────────────────────────────────
    // Layout fix: React Native sets the size via its
    // own layout pass. We must force-apply that to our
    // children so PreviewView never stays 0×0.
    // ───────────────────────────────────────────────
    override fun requestLayout() {
        super.requestLayout()
        post(::measureAndLayout)
    }

    private fun measureAndLayout() {
        measure(
            MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
        )
        layout(left, top, right, bottom)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (cameraProvider != null) {
            bindCameraUseCases()
        } else {
            setupCamera()
        }
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        try {
            cameraProvider?.unbindAll()
        } catch (e: Exception) {
            Log.e("NativeCameraView", "Error unbinding camera on detach", e)
        }
    }

    private fun setupCamera() {
        val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
        cameraProviderFuture.addListener({
            try {
                cameraProvider = cameraProviderFuture.get()
                bindCameraUseCases()
            } catch (e: Exception) {
                Log.e("NativeCameraView", "Error setting up camera provider", e)
            }
        }, ContextCompat.getMainExecutor(context))
    }

    private fun bindCameraUseCases() {
        val provider = cameraProvider ?: return
        val activity = (context as? ThemedReactContext)?.currentActivity as? LifecycleOwner
        if (activity == null) {
            Log.e("NativeCameraView", "No LifecycleOwner found – camera cannot bind")
            return
        }

        provider.unbindAll()

        val cameraSelector = if (cameraType == "front") {
            CameraSelector.DEFAULT_FRONT_CAMERA
        } else {
            CameraSelector.DEFAULT_BACK_CAMERA
        }

        val preview = Preview.Builder().build().also {
            it.setSurfaceProvider(previewView.surfaceProvider)
        }

        imageCapture = ImageCapture.Builder()
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
            .build()

        try {
            provider.bindToLifecycle(activity, cameraSelector, preview, imageCapture)
            Log.d("NativeCameraView", "Camera bound successfully – type=$cameraType")
        } catch (e: Exception) {
            Log.e("NativeCameraView", "Use case binding failed", e)
        }
    }

    fun setCameraType(type: String) {
        if (this.cameraType != type) {
            this.cameraType = type
            if (cameraProvider != null) bindCameraUseCases()
        }
    }

    fun setFlashMode(flash: String) {
        this.flashMode = flash
    }

    fun setPhotoCaptureTrigger(trigger: Int) {
        if (this.photoCaptureTrigger != trigger && trigger > 0) {
            this.photoCaptureTrigger = trigger
            takePhoto()
        }
    }

    private fun takePhoto() {
        val capture = imageCapture ?: return
        val reactContext = context as? ThemedReactContext ?: return

        val outputFile = File(context.cacheDir, "${UUID.randomUUID()}.jpg")
        val outputOptions = ImageCapture.OutputFileOptions.Builder(outputFile).build()

        val flash = when (flashMode) {
            "on" -> ImageCapture.FLASH_MODE_ON
            "auto" -> ImageCapture.FLASH_MODE_AUTO
            else -> ImageCapture.FLASH_MODE_OFF
        }
        capture.flashMode = flash

        capture.takePicture(
            outputOptions,
            ContextCompat.getMainExecutor(context),
            object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                    val uri = Uri.fromFile(outputFile).toString()
                    val event = Arguments.createMap().apply {
                        putString("uri", uri)
                    }
                    reactContext.getJSModule(RCTEventEmitter::class.java)
                        ?.receiveEvent(id, "onPhotoCaptured", event)
                }

                override fun onError(exception: ImageCaptureException) {
                    Log.e("NativeCameraView", "Photo capture failed: ${exception.message}", exception)
                    // Emit a null-uri event so the JS side can reset isCapturing
                    val event = Arguments.createMap().apply {
                        putNull("uri")
                        putString("error", exception.message)
                    }
                    reactContext.getJSModule(RCTEventEmitter::class.java)
                        ?.receiveEvent(id, "onPhotoCaptured", event)
                }
            }
        )
    }
}
