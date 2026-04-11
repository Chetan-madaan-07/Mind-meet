export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

export type MainStackParamList = {
  Dashboard: undefined;
  VoiceCall: { roomId: string; title: string };
};
