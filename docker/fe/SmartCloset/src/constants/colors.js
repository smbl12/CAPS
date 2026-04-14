// 앱 전체에서 사용하는 색상 상수

const LIGHT_COLORS = {
    primary: '#6C63FF',       // 메인 보라색
    primaryLight: '#A89CFF',
    primaryDark: '#4B44CC',

    background: '#F8F8FC',
    surface: '#FFFFFF',

    textPrimary: '#1A1A2E',
    textSecondary: '#6B7280',
    textLight: '#9CA3AF',

    border: '#E5E7EB',

    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',

    tabBar: '#FFFFFF',
    tabIconActive: '#6C63FF',
    tabIconInactive: '#9CA3AF',
};

const DARK_COLORS = {
    primary: '#8B84FF',       // 다크모드에서 더 밝은 보라
    primaryLight: '#B9B0FF',
    primaryDark: '#5E56E6',

    background: '#121212',
    surface: '#1E1E1E',

    textPrimary: '#F1F1F1',
    textSecondary: '#A0A0A0',
    textLight: '#6B7280',

    border: '#2C2C2C',

    success: '#34D399',
    warning: '#FBBF24',
    error: '#F87171',

    tabBar: '#1E1E1E',
    tabIconActive: '#8B84FF',
    tabIconInactive: '#6B7280',
};

// 기존 하위 호환성을 위해 COLORS는 Light 설정으로 내보내기
export const COLORS = LIGHT_COLORS;
export const THEMES = {
    light: LIGHT_COLORS,
    dark: DARK_COLORS,
};
