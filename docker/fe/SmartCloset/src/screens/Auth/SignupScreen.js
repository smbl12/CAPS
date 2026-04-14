import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

// ⚠️ [DEV ONLY] 위치 더미 데이터 — 실제 API 또는 행정구역 DB 연동 후 교체
const CITIES = ['비공개', '서울', '인천', '경기', '부산', '대구', '대전', '광주', '울산', '세종'];
const DISTRICTS = {
    '서울': ['강남구', '서초구', '마포구', '종로구', '용산구', '성동구', '송파구', '강서구', '은평구', '노원구'],
    '인천': ['미추홀구', '연수구', '남동구', '부평구', '계양구', '서구', '중구', '동구'],
    '경기': ['수원시', '성남시', '의정부시', '안양시', '부천시', '광명시', '평택시', '안산시', '고양시'],
    '부산': ['해운대구', '수영구', '남구', '동래구', '부산진구', '사상구'],
};
const DONGS = {
    '강남구': ['역삼동', '삼성동', '논현동', '청담동', '압구정동'],
    '서초구': ['서초동', '방배동', '반포동', '잠원동'],
    '미추홀구': ['주안동', '숭의동', '용현동'],
};

export default function SignupScreen({ navigation }) {
    const insets = useSafeAreaInsets();

    const [form, setForm] = useState({
        userId: '', name: '', email: '', emailCode: '',
        password: '', passwordConfirm: '',
        gender: '', city: '', district: '', dong: '',
    });
    const [emailSent, setEmailSent] = useState(false);
    const [emailVerified, setEmailVerified] = useState(false);
    const [pwVisible, setPwVisible] = useState(false);
    const [pwcVisible, setPwcVisible] = useState(false);

    const set = (key) => (val) => setForm(f => ({ ...f, [key]: val }));

    const sendEmailCode = () => {
        if (!form.email.includes('@')) { Alert.alert('오류', '올바른 이메일을 입력하세요.'); return; }
        // TODO: [DEV ONLY] 실제 이메일 인증 API 연동 필요
        setEmailSent(true);
        Alert.alert('인증 코드 발송', `${form.email}로 인증 코드를 발송했습니다.\n(개발용: 코드 1234 입력)`);
    };

    const verifyEmail = () => {
        // TODO: [DEV ONLY] 서버 인증 코드 검증 로직으로 교체
        if (form.emailCode === '1234') {
            setEmailVerified(true);
            Alert.alert('인증 완료', '이메일이 인증되었습니다.');
        } else {
            Alert.alert('오류', '인증 코드가 올바르지 않습니다.');
        }
    };

    const handleSignup = () => {
        const { userId, name, email, password, passwordConfirm } = form;
        if (!userId || !name || !email || !password || !passwordConfirm) {
            Alert.alert('입력 오류', '필수 항목을 모두 입력해주세요.'); return;
        }
        if (!emailVerified) { Alert.alert('오류', '이메일 인증을 완료해주세요.'); return; }
        if (password !== passwordConfirm) { Alert.alert('오류', '비밀번호가 일치하지 않습니다.'); return; }
        Alert.alert('회원가입 완료', '회원가입이 완료되었습니다. 로그인 해주세요.', [
            { text: '로그인', onPress: () => navigation.replace('Login') },
        ]);
    };

    const Field = ({ label, required, children }) => (
        <View style={styles.fieldWrap}>
            <Text style={styles.fieldLabel}>{label}{required && <Text style={{ color: COLORS.error }}> *</Text>}</Text>
            {children}
        </View>
    );

    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView style={[styles.container, { paddingTop: insets.top + 12 }]}
                contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={styles.backText}>← 돌아가기</Text>
                </TouchableOpacity>
                <Text style={styles.title}>회원가입</Text>

                {/* 필수 항목 */}
                <Text style={styles.sectionTitle}>필수 정보</Text>

                <Field label="아이디" required>
                    <TextInput style={styles.input} placeholder="영문·숫자 조합 4~20자"
                        placeholderTextColor={COLORS.textLight} value={form.userId}
                        onChangeText={set('userId')} autoCapitalize="none" />
                </Field>

                <Field label="이름" required>
                    <TextInput style={styles.input} placeholder="실명 또는 닉네임"
                        placeholderTextColor={COLORS.textLight} value={form.name}
                        onChangeText={set('name')} />
                </Field>

                <Field label="이메일" required>
                    <View style={styles.rowInput}>
                        <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="example@email.com" placeholderTextColor={COLORS.textLight}
                            value={form.email} onChangeText={set('email')}
                            keyboardType="email-address" autoCapitalize="none" />
                        <TouchableOpacity style={styles.smBtn} onPress={sendEmailCode} activeOpacity={0.8}>
                            <Text style={styles.smBtnText}>{emailSent ? '재발송' : '인증 발송'}</Text>
                        </TouchableOpacity>
                    </View>
                    {emailSent && !emailVerified && (
                        <View style={[styles.rowInput, { marginTop: 8 }]}>
                            <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="인증 코드 6자리" placeholderTextColor={COLORS.textLight}
                                value={form.emailCode} onChangeText={set('emailCode')}
                                keyboardType="number-pad" />
                            <TouchableOpacity style={styles.smBtn} onPress={verifyEmail} activeOpacity={0.8}>
                                <Text style={styles.smBtnText}>확인</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                    {emailVerified && <Text style={styles.verifiedText}>✅ 인증 완료</Text>}
                </Field>

                <Field label="비밀번호" required>
                    <View style={styles.rowInput}>
                        <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="8자 이상, 영문+숫자+특수문자" placeholderTextColor={COLORS.textLight}
                            value={form.password} onChangeText={set('password')}
                            secureTextEntry={!pwVisible} />
                        <TouchableOpacity onPress={() => setPwVisible(v => !v)} style={styles.eyeBtn}>
                            <Text>{pwVisible ? '🙈' : '👁'}</Text>
                        </TouchableOpacity>
                    </View>
                </Field>

                <Field label="비밀번호 확인" required>
                    <View style={styles.rowInput}>
                        <TextInput style={[styles.input, { flex: 1, marginBottom: 0 }]}
                            placeholder="비밀번호 재입력" placeholderTextColor={COLORS.textLight}
                            value={form.passwordConfirm} onChangeText={set('passwordConfirm')}
                            secureTextEntry={!pwcVisible} />
                        <TouchableOpacity onPress={() => setPwcVisible(v => !v)} style={styles.eyeBtn}>
                            <Text>{pwcVisible ? '🙈' : '👁'}</Text>
                        </TouchableOpacity>
                    </View>
                    {form.password && form.passwordConfirm && (
                        <Text style={{ fontSize: 12, marginTop: 4, color: form.password === form.passwordConfirm ? COLORS.success : COLORS.error }}>
                            {form.password === form.passwordConfirm ? '✅ 비밀번호 일치' : '❌ 비밀번호 불일치'}
                        </Text>
                    )}
                </Field>

                {/* 선택 항목 */}
                <Text style={[styles.sectionTitle, { marginTop: 24 }]}>추가 정보 (선택)</Text>

                <Field label="성별">
                    <View style={styles.genderRow}>
                        {['남성', '여성', '비공개'].map(g => (
                            <TouchableOpacity key={g} style={[styles.genderBtn,
                            form.gender === g && styles.genderBtnActive]}
                                onPress={() => set('gender')(g)}>
                                <Text style={[styles.genderText, form.gender === g && { color: '#fff' }]}>{g}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </Field>

                <Field label="거주 지역">
                    {/* 시/도 */}
                    <Text style={styles.subLabel}>시/도</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                        <View style={styles.chipRow}>
                            {CITIES.map(c => (
                                <TouchableOpacity key={c} style={[styles.chip, form.city === c && styles.chipActive]}
                                    onPress={() => set('city')(c)}>
                                    <Text style={[styles.chipText, form.city === c && { color: '#fff' }]}>{c}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </ScrollView>
                    {/* 구/군 */}
                    {form.city && form.city !== '비공개' && DISTRICTS[form.city] && <>
                        <Text style={styles.subLabel}>구/군</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                            <View style={styles.chipRow}>
                                {DISTRICTS[form.city].map(d => (
                                    <TouchableOpacity key={d} style={[styles.chip, form.district === d && styles.chipActive]}
                                        onPress={() => set('district')(d)}>
                                        <Text style={[styles.chipText, form.district === d && { color: '#fff' }]}>{d}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>
                    </>}
                    {/* 동 */}
                    {form.district && form.city !== '비공개' && DONGS[form.district] && <>
                        <Text style={styles.subLabel}>동</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.chipRow}>
                                {DONGS[form.district].map(d => (
                                    <TouchableOpacity key={d} style={[styles.chip, form.dong === d && styles.chipActive]}
                                        onPress={() => set('dong')(d)}>
                                        <Text style={[styles.chipText, form.dong === d && { color: '#fff' }]}>{d}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>
                    </>}
                </Field>

                <TouchableOpacity style={styles.signupBtn} onPress={handleSignup} activeOpacity={0.85}>
                    <Text style={styles.signupBtnText}>회원가입 완료</Text>
                </TouchableOpacity>

                <View style={{ height: 40 }} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    content: { paddingHorizontal: 24, paddingBottom: 60 },
    backBtn: { marginBottom: 12 },
    backText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
    title: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 24 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
    fieldWrap: { marginBottom: 16 },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 6 },
    subLabel: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
    input: {
        borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12,
        paddingHorizontal: 14, paddingVertical: 12,
        fontSize: 14, color: COLORS.textPrimary, backgroundColor: COLORS.surface,
        marginBottom: 0,
    },
    rowInput: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    smBtn: {
        backgroundColor: COLORS.primary, borderRadius: 10,
        paddingHorizontal: 12, paddingVertical: 13,
    },
    smBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    eyeBtn: { padding: 8 },
    verifiedText: { fontSize: 12, color: COLORS.success, marginTop: 4 },
    genderRow: { flexDirection: 'row', gap: 10 },
    genderBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1.5, borderColor: COLORS.border, alignItems: 'center', backgroundColor: COLORS.surface },
    genderBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    genderText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
    chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
    chip: {
        borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20,
        paddingHorizontal: 14, paddingVertical: 7, backgroundColor: COLORS.surface,
    },
    chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    chipText: { fontSize: 13, color: COLORS.textPrimary },
    signupBtn: {
        backgroundColor: COLORS.primary, borderRadius: 14,
        paddingVertical: 16, alignItems: 'center', marginTop: 24,
        shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
    },
    signupBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
