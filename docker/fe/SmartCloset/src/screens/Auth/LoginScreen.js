import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/colors';

export default function LoginScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { login } = useAuth();

    const [id, setId] = useState('');
    const [pw, setPw] = useState('');
    const [pwVisible, setPwVisible] = useState(false);

    const handleLogin = () => {
        if (!id.trim() || !pw.trim()) {
            Alert.alert('입력 오류', '아이디와 비밀번호를 모두 입력해주세요.');
            return;
        }
        // TODO: [DEV ONLY] 서버 인증 연동 후 아래 임시 로직 제거
        login({ id: id.trim(), name: id.trim(), email: `${id.trim()}@smartcloset.local` });
        navigation.goBack();
    };

    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
                style={[styles.container, { paddingTop: insets.top + 20 }]}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
            >
                {/* 헤더 */}
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={styles.backText}>← 돌아가기</Text>
                </TouchableOpacity>

                <Text style={styles.logo}>👗</Text>
                <Text style={styles.title}>스마트 옷장</Text>
                <Text style={styles.subtitle}>나만의 디지털 옷장에 오신 것을 환영합니다</Text>

                {/* 입력 폼 */}
                <View style={styles.form}>
                    <View style={styles.inputWrap}>
                        <Text style={styles.inputLabel}>아이디</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="아이디를 입력하세요"
                            placeholderTextColor={COLORS.textLight}
                            value={id}
                            onChangeText={setId}
                            autoCapitalize="none"
                        />
                    </View>

                    <View style={styles.inputWrap}>
                        <Text style={styles.inputLabel}>비밀번호</Text>
                        <View style={styles.pwRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="비밀번호를 입력하세요"
                                placeholderTextColor={COLORS.textLight}
                                value={pw}
                                onChangeText={setPw}
                                secureTextEntry={!pwVisible}
                            />
                            <TouchableOpacity onPress={() => setPwVisible(v => !v)} style={styles.eyeBtn}>
                                <Text>{pwVisible ? '🙈' : '👁'}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} activeOpacity={0.85}>
                        <Text style={styles.loginBtnText}>로그인</Text>
                    </TouchableOpacity>

                    {/* 링크 */}
                    <View style={styles.linkRow}>
                        <TouchableOpacity onPress={() => Alert.alert('준비 중', '아이디/비밀번호 찾기 기능은 준비 중입니다.')}>
                            <Text style={styles.link}>아이디 찾기</Text>
                        </TouchableOpacity>
                        <Text style={styles.linkSep}>|</Text>
                        <TouchableOpacity onPress={() => Alert.alert('준비 중', '비밀번호 찾기는 준비 중입니다.')}>
                            <Text style={styles.link}>비밀번호 찾기</Text>
                        </TouchableOpacity>
                        <Text style={styles.linkSep}>|</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
                            <Text style={[styles.link, { color: COLORS.primary, fontWeight: '700' }]}>회원가입</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* ⚠️ [DEV ONLY] 임시 개발 로그인 — TODO: 서버 인증 완성 후 삭제 */}
                <TouchableOpacity
                    style={styles.devBtn}
                    onPress={() => {
                        login({ id: 'devuser', name: '개발자 계정', email: 'dev@smartcloset.local', prefTestDone: true });
                        navigation.goBack();
                    }}
                >
                    <Text style={styles.devBtnText}>🛠️ [DEV] 임시 로그인</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    content: { paddingHorizontal: 28, paddingBottom: 40 },
    backBtn: { marginBottom: 24 },
    backText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
    logo: { fontSize: 56, textAlign: 'center', marginBottom: 8 },
    title: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
    subtitle: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 36 },
    form: { gap: 16 },
    inputWrap: { gap: 6 },
    inputLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
    input: {
        borderWidth: 1.5, borderColor: COLORS.border,
        borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13,
        fontSize: 15, color: COLORS.textPrimary, backgroundColor: COLORS.surface,
    },
    pwRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    eyeBtn: { padding: 8 },
    loginBtn: {
        backgroundColor: COLORS.primary, borderRadius: 14,
        paddingVertical: 16, alignItems: 'center', marginTop: 8,
        shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
    },
    loginBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
    linkRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 },
    link: { fontSize: 13, color: COLORS.textSecondary },
    linkSep: { fontSize: 13, color: COLORS.border },
    devBtn: {
        marginTop: 32, borderWidth: 1.5, borderColor: '#f57c00', borderStyle: 'dashed',
        borderRadius: 12, paddingVertical: 12, alignItems: 'center',
        backgroundColor: 'rgba(245,124,0,0.07)',
    },
    devBtnText: { color: '#f57c00', fontWeight: '700', fontSize: 13 },
});
