import React, { createContext, useContext, useState, useRef, useCallback } from 'react';

const MenuContext = createContext(null);

export function MenuProvider({ children }) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const navigatorRef = useRef(null);

    const setNavigator = useCallback((nav) => {
        navigatorRef.current = nav;
    }, []);

    const navigateTo = useCallback((screen, params) => {
        if (navigatorRef.current) {
            navigatorRef.current.navigate(screen, params);
        }
    }, []);

    return (
        <MenuContext.Provider value={{
            isMenuOpen,
            openMenu: () => setIsMenuOpen(true),
            closeMenu: () => setIsMenuOpen(false),
            setNavigator,
            navigateTo,
        }}>
            {children}
        </MenuContext.Provider>
    );
}

export function useMenu() {
    const ctx = useContext(MenuContext);
    if (!ctx) throw new Error('useMenu must be used within MenuProvider');
    return ctx;
}
