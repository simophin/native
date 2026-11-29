export interface NetInfoState {
    isConnected: boolean | null;
    isInternetReachable: boolean | null;
}

const NetInfo = {
    addEventListener(_listener: (state: NetInfoState) => void) {
        return () => undefined;
    },
    async fetch(): Promise<NetInfoState> {
        return { isConnected: true, isInternetReachable: true };
    },
};

export default NetInfo;
