import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    // TODO: 실제 로그인 구현 시 서버 인증 연동
    const [user, setUser] = useState(null);   // null = 비로그인
    // TODO: 실제 선호도 테스트 완료 여부는 서버에서 가져와야 함
    const [hasPrefTest, setHasPrefTest] = useState(false);

    const login = (userData) => {
        setUser(userData);
        // 개발 계정 또는 서버에서 테스트 완료 정보를 받은 경우 자동 설정
        if (userData?.prefTestDone) setHasPrefTest(true);
    };
    const logout = () => { setUser(null); setHasPrefTest(false); };

    // 선호도 테스트 완료 처리
    const completePrefTest = () => setHasPrefTest(true);

    return (
        <AuthContext.Provider value={{
            user,
            isLoggedIn: !!user,
            hasPrefTest,            // 선호도 테스트 완료 여부
            login,
            logout,
            completePrefTest,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
