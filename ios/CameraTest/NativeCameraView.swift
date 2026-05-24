import UIKit
import AVFoundation
import React

@objc(NativeCameraView)
class NativeCameraView: UIView, AVCapturePhotoCaptureDelegate {

  private let session = AVCaptureSession()
  private let sessionQueue = DispatchQueue(label: "camera.session.queue", qos: .userInitiated)
  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var videoInput: AVCaptureDeviceInput?
  private let photoOutput = AVCapturePhotoOutput()
  private var sessionConfigured = false

  // MARK: – React Native Props
  @objc var onPhotoCaptured: RCTDirectEventBlock?

  @objc var cameraType: String = "back" {
    didSet {
      if cameraType != oldValue {
        switchCamera()
      }
    }
  }

  @objc var flashMode: String = "off"

  @objc var photoCaptureTrigger: NSNumber? {
    didSet {
      if let trigger = photoCaptureTrigger,
         let old = oldValue,
         trigger.intValue != old.intValue {
        capturePhoto()
      } else if photoCaptureTrigger != nil && oldValue == nil {
        capturePhoto()
      }
    }
  }

  // MARK: – Init
  override init(frame: CGRect) {
    super.init(frame: frame)
    setupPreviewLayer()
  }

  required init?(coder: NSCoder) {
    super.init(coder: coder)
    setupPreviewLayer()
  }

  deinit {
    stopSession()
  }

  // MARK: – Layout
  // Called every time React Native applies a new frame to this view.
  override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer?.frame = bounds

    // Start the camera only after we actually have a non-zero frame.
    if !sessionConfigured && bounds.width > 0 && bounds.height > 0 {
      sessionConfigured = true
      checkPermissionsAndStart()
    }
  }

  // MARK: – Preview Layer
  private func setupPreviewLayer() {
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    layer.frame = bounds
    self.layer.addSublayer(layer)
    previewLayer = layer
  }

  // MARK: – Permissions & Session Setup
  private func checkPermissionsAndStart() {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      setupSession()
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
        DispatchQueue.main.async {
          if granted {
            self?.setupSession()
          }
        }
      }
    case .denied, .restricted:
      print("NativeCameraView: Camera permission denied")
    @unknown default:
      break
    }
  }

  private func setupSession() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }

      self.session.beginConfiguration()
      self.session.sessionPreset = .photo

      // Add photo output
      if self.session.canAddOutput(self.photoOutput) {
        self.session.addOutput(self.photoOutput)
      }

      self.session.commitConfiguration()

      // Add camera input based on current cameraType
      self.addCameraInput(position: self.cameraType == "front" ? .front : .back)

      if !self.session.isRunning {
        self.session.startRunning()
      }
    }
  }

  // MARK: – Camera Input Management
  private func addCameraInput(position: AVCaptureDevice.Position) {
    // Must be called from sessionQueue
    guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) else {
      print("NativeCameraView: No camera device found for position \(position)")
      return
    }

    do {
      let input = try AVCaptureDeviceInput(device: device)
      // Remove old input first
      if let current = videoInput {
        session.removeInput(current)
      }
      if session.canAddInput(input) {
        session.addInput(input)
        videoInput = input
      } else {
        print("NativeCameraView: Cannot add input for position \(position)")
      }
    } catch {
      print("NativeCameraView: Error creating input – \(error)")
    }
  }

  private func switchCamera() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      let position: AVCaptureDevice.Position = self.cameraType == "front" ? .front : .back
      self.session.beginConfiguration()
      self.addCameraInput(position: position)
      self.session.commitConfiguration()
    }
  }

  private func stopSession() {
    sessionQueue.async { [weak self] in
      if self?.session.isRunning == true {
        self?.session.stopRunning()
      }
    }
  }

  // MARK: – Photo Capture
  private func capturePhoto() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }

      guard self.session.isRunning else {
        // Session not running yet – notify JS so the overlay clears
        DispatchQueue.main.async {
          self.onPhotoCaptured?(["uri": NSNull(), "error": "Camera session not running"])
        }
        return
      }

      let settings = AVCapturePhotoSettings()

      // Only set flash if the device supports it
      let connection = self.photoOutput.connection(with: .video)
      if connection != nil && self.photoOutput.supportedFlashModes.contains(.on) {
        switch self.flashMode {
        case "on":   settings.flashMode = .on
        case "auto": settings.flashMode = .auto
        default:     settings.flashMode = .off
        }
      }

      self.photoOutput.capturePhoto(with: settings, delegate: self)
    }
  }

  // MARK: – AVCapturePhotoCaptureDelegate
  func photoOutput(_ output: AVCapturePhotoOutput,
                   didFinishProcessingPhoto photo: AVCapturePhoto,
                   error: Error?) {

    // Always dispatch result on main thread so RN event bridge is happy
    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }

      if let error = error {
        print("NativeCameraView: Capture error – \(error.localizedDescription)")
        self.onPhotoCaptured?(["uri": NSNull(), "error": error.localizedDescription])
        return
      }

      guard let imageData = photo.fileDataRepresentation() else {
        self.onPhotoCaptured?(["uri": NSNull(), "error": "Could not get image data"])
        return
      }

      let tempDir = FileManager.default.temporaryDirectory
      let fileURL = tempDir.appendingPathComponent("\(UUID().uuidString).jpg")

      do {
        try imageData.write(to: fileURL)
        // Use absoluteString so React Native <Image source={{uri:...}}> works correctly
        self.onPhotoCaptured?(["uri": fileURL.absoluteString])
      } catch {
        print("NativeCameraView: Save error – \(error.localizedDescription)")
        self.onPhotoCaptured?(["uri": NSNull(), "error": error.localizedDescription])
      }
    }
  }
}
