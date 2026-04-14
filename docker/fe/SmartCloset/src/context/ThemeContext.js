import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
// AsyncStorage가 있다면 주석 해제하여 사용
// import AsyncStorage from '@react-native-async-storage/async-storage';
import { THEMES } from '../constants/colors';

const ThemeContext = createContext({
    isDark: false,
    colors: THEMES.light,
    toggleTheme: () => { },
    setThemeOverride: (themeMode) => { }, // 'light' | 'dark' | 'system'
});

export function ThemeProvider({ children }) {
    const systemTheme = useColorScheme();
    const [themeMode, setThemeMode] = useState('system'); // 기본값 시스템 설정 따름

    // AsyncStorage에서 사용자 설정 불러오기
    useEffect(() => {
        // const loadTheme = async () => {
        //     try {
        //         const saved = await AsyncStorage.getItem('themeMode');
        //         if (saved) setThemeMode(saved);
        //     } catch (e) { console.error('Failed to load theme mode', e); }
        // };
        // loadTheme();
    }, []);

    const isDark = themeMode === 'dark' || (themeMode === 'system' && systemTheme === 'dark');
    const colors = isDark ? THEMES.dark : THEMES.light;

    const toggleTheme = () => {
        const nextMode = isDark ? 'light' : 'dark';
        setThemeMode(nextMode);
        // AsyncStorage.setItem('themeMode', nextMode);
    };

    const setThemeOverride = (mode) => {
        setThemeMode(mode);
        // AsyncStorage.setItem('themeMode', mode);
    };

    return (
        <ThemeContext.Provider value={{ isDark, colors, toggleTheme, setThemeOverride }}>
            {children}
        </ThemeContext.Provider>
    );
}

export const useTheme = () => useContext(ThemeContext);
