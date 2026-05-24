import UIKit
import AVFoundation
import React

@objc(NativeCameraView)
class NativeCameraView: UIView, AVCapturePhotoCaptureDelegate {
  
  private let session = AVCaptureSession()
  private let sessionQueue = DispatchQueue(label: "camera.session.queue")
  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var videoInput: AVCaptureDeviceInput?
  private let photoOutput = AVCapturePhotoOutput()
  
  // React Native Props
  @objc var onPhotoCaptured: RCTDirectEventBlock?
  
  @objc var cameraType: String = "back" {
    didSet {
      if cameraType != oldValue {
        configureSession()
      }
    }
  }
  
  @objc var flashMode: String = "off"
  
  @objc var photoCaptureTrigger: NSNumber? {
    didSet {
      // Trigger capture when the value changes (e.g. increments)
      if photoCaptureTrigger != oldValue, photoCaptureTrigger != nil {
        capturePhoto()
      }
    }
  }
  
  override init(frame: CGRect) {
    super.init(frame: frame)
    setupPreviewLayer()
    checkPermissionsAndStart()
  }
  
  required init?(coder: NSCoder) {
    super.init(coder: coder)
    setupPreviewLayer()
    checkPermissionsAndStart()
  }
  
  deinit {
    stopSession()
  }
  
  override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer?.frame = self.bounds
  }
  
  private func setupPreviewLayer() {
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.videoGravity = .resizeAspectFill
    self.layer.addSublayer(layer)
    self.previewLayer = layer
  }
  
  private func checkPermissionsAndStart() {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      setupSession()
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
        if granted {
          self?.setupSession()
        }
      }
    default:
      break
    }
  }
  
  private func setupSession() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      
      self.session.beginConfiguration()
      self.session.sessionPreset = .photo
      
      // Add Photo Output
      if self.session.canAddOutput(self.photoOutput) {
        self.session.addOutput(self.photoOutput)
      }
      
      self.session.commitConfiguration()
      
      // Add initial camera input
      self.configureSession()
      
      // Start session
      if !self.session.isRunning {
        self.session.startRunning()
      }
    }
  }
  
  private func configureSession() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      
      self.session.beginConfiguration()
      
      // Remove current input if exists
      if let currentInput = self.videoInput {
        self.session.removeInput(currentInput)
      }
      
      // Choose camera device
      let position: AVCaptureDevice.Position = (self.cameraType == "front") ? .front : .back
      
      guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) else {
        print("Failed to get camera device")
        self.session.commitConfiguration()
        return
      }
      
      do {
        let input = try AVCaptureDeviceInput(device: device)
        if self.session.canAddInput(input) {
          self.session.addInput(input)
          self.videoInput = input
        } else {
          print("Failed to add video input")
        }
      } catch {
        print("Error creating camera input: \(error)")
      }
      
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
  
  private func capturePhoto() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      guard self.session.isRunning else { return }
      
      let settings = AVCapturePhotoSettings()
      
      // Configure Flash
      if self.photoOutput.supportedFlashModes.contains(.on) {
        switch self.flashMode {
        case "on":
          settings.flashMode = .on
        case "auto":
          settings.flashMode = .auto
        default:
          settings.flashMode = .off
        }
      } else {
        settings.flashMode = .off
      }
      
      self.photoOutput.capturePhoto(with: settings, delegate: self)
    }
  }
  
  // MARK: - AVCapturePhotoCaptureDelegate
  
  func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
    if let error = error {
      print("Error capturing photo: \(error)")
      return
    }
    
    guard let imageData = photo.fileDataRepresentation() else {
      print("Error getting image data representation")
      return
    }
    
    let tempDir = FileManager.default.temporaryDirectory
    let fileName = "\(UUID().uuidString).jpg"
    let fileURL = tempDir.appendingPathComponent(fileName)
    
    do {
      try imageData.write(to: fileURL)
      
      DispatchQueue.main.async { [weak self] in
        guard let self = self else { return }
        self.onPhotoCaptured?(["uri": fileURL.absoluteString])
      }
    } catch {
      print("Error saving image to disk: \(error)")
    }
  }
}
