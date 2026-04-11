/**
 * Mock WebRTC implementation for Expo Go testing
 * Replace with real react-native-webrtc when using development build
 */

export class MediaStream {
  constructor() {}
  getAudioTracks() {
    return [{ enabled: true }];
  }
  toURL() {
    return '';
  }
}

export class RTCPeerConnection {
  constructor() {}
  addStream() {}
  removeStream() {}
  close() {}
}

export const RTCView = () => null;

export const mediaDevices = {
  getUserMedia: async () => new MediaStream(),
};

export default {
  MediaStream,
  RTCPeerConnection,
  RTCView,
  mediaDevices,
};
