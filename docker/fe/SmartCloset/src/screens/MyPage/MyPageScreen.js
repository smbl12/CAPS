import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView,
    Modal, TextInput, Alert, Switch
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

// ── 프로필 편집 모달 ───────────────────────────────────
function EditProfileModal({ visible, user, onClose, onSave, colors }) {
    const [nickname, setNickname] = useState(user?.name ?? '');
    const [email, setEmail] = useState(user?.email ?? '');
    const [bio, setBio] = useState(user?.bio ?? '');
    const [currentPw, setCurrentPw] = useState('');
    const [newPw, setNewPw] = useState('');
    const [confirmPw, setConfirmPw] = useState('');

    const dynamicEditStyles = getEditStyles(colors || COLORS); // Fallback for COLORS

    const handleSave = () => {
        if (newPw && newPw !== confirmPw) {
            Alert.alert('오류', '새 비밀번호가 일치하지 않습니다.');
            return;
        }
        onSave({ name: nickname, email, bio });
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={dynamicEditStyles.container}>
                <View style={dynamicEditStyles.header}>
                    <TouchableOpacity onPress={onClose} style={dynamicEditStyles.cancelBtn}>
                        <Text style={dynamicEditStyles.cancelText}>취소</Text>
                    </TouchableOpacity>
                    <Text style={dynamicEditStyles.title}>프로필 수정</Text>
                    <TouchableOpacity onPress={handleSave} style={dynamicEditStyles.saveBtn}>
                        <Text style={dynamicEditStyles.saveText}>저장</Text>
                    </TouchableOpacity>
                </View>
                <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>

                    {/* 아이디 (읽기 전용) */}
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>아이디 (변경 불가)</Text>
                        <View style={dynamicEditStyles.inputReadonly}>
                            <Text style={dynamicEditStyles.readonlyText}>{user?.username ?? user?.email?.split('@')[0] ?? 'user_id'}</Text>
                            <Text style={dynamicEditStyles.lockedIcon}>🔒</Text>
                        </View>
                    </View>

                    {/* 닉네임 */}
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>닉네임</Text>
                        <TextInput
                            style={dynamicEditStyles.input}
                            value={nickname}
                            onChangeText={setNickname}
                            placeholder="닉네임 입력"
                            placeholderTextColor={colors?.textLight}
                        />
                    </View>

                    {/* 이메일 */}
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>이메일</Text>
                        <TextInput
                            style={dynamicEditStyles.input}
                            value={email}
                            onChangeText={setEmail}
                            placeholder="이메일 입력"
                            placeholderTextColor={colors?.textLight}
                            keyboardType="email-address"
                            autoFocus={false}
                            autoCapitalize="none"
                        />
                    </View>

                    {/* 자기소개 */}
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>자기소개</Text>
                        <TextInput
                            style={[dynamicEditStyles.input, { minHeight: 80 }]}
                            value={bio}
                            onChangeText={setBio}
                            placeholder="나를 소개해보세요..."
                            placeholderTextColor={colors?.textLight}
                            multiline
                        />
                    </View>

                    {/* 비밀번호 변경 */}
                    <View style={dynamicEditStyles.section}>
                        <Text style={dynamicEditStyles.sectionTitle}>🔐 비밀번호 변경</Text>
                    </View>
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>현재 비밀번호</Text>
                        <TextInput
                            style={dynamicEditStyles.input}
                            value={currentPw}
                            onChangeText={setCurrentPw}
                            placeholder="현재 비밀번호"
                            placeholderTextColor={colors?.textLight}
                            secureTextEntry
                        />
                    </View>
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>새 비밀번호</Text>
                        <TextInput
                            style={dynamicEditStyles.input}
                            value={newPw}
                            onChangeText={setNewPw}
                            placeholder="8자 이상"
                            placeholderTextColor={colors?.textLight}
                            secureTextEntry
                        />
                    </View>
                    <View style={dynamicEditStyles.field}>
                        <Text style={dynamicEditStyles.label}>새 비밀번호 확인</Text>
                        <TextInput
                            style={dynamicEditStyles.input}
                            value={confirmPw}
                            onChangeText={setConfirmPw}
                            placeholder="비밀번호 재입력"
                            placeholderTextColor={colors?.textLight}
                            secureTextEntry
                        />
                    </View>
                </ScrollView>
            </View>
        </Modal>
    );
}

// ── 메인 마이페이지 ────────────────────────────────────
export default function MyPageScreen() {
    const insets = useSafeAreaInsets();
    const { user, isLoggedIn } = useAuth();
    const { isDark, toggleTheme, colors } = useTheme();
    const [showEdit, setShowEdit] = useState(false);
    const [profile, setProfile] = useState({
        name: user?.name ?? '스마트 옷장 유저',
        email: user?.email ?? 'user@example.com',
        bio: user?.bio ?? '나만의 스타일을 기록 중 ✨',
        username: user?.username ?? user?.email?.split('@')[0] ?? 'smartcloset_user',
    });

    const dynamicStyles = getStyles(colors);

    const stats = [
        { label: '기록한 날', value: '0일', icon: '📅' },
        { label: '총 착장', value: '0벌', icon: '👗' },
        { label: '팔로워', value: '0', icon: '👥' },
        { label: '팔로잉', value: '0', icon: '🌟' },
    ];

    return (
        <View style={[dynamicStyles.container, { paddingTop: insets.top }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
                {/* 헤더 */}
                <View style={dynamicStyles.header}>
                    <Text style={dynamicStyles.headerTitle}>👤 마이페이지</Text>
                </View>

                {/* 프로필 카드 */}
                <View style={dynamicStyles.profileCard}>
                    <View style={dynamicStyles.avatarWrap}>
                        <View style={dynamicStyles.avatar}>
                            <Text style={{ fontSize: 44 }}>😊</Text>
                        </View>
                        {isLoggedIn && (
                            <TouchableOpacity style={dynamicStyles.editAvatarBtn} activeOpacity={0.8}>
                                <Text style={{ fontSize: 12 }}>📷</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <Text style={dynamicStyles.nickname}>{profile.name}</Text>
                    <Text style={dynamicStyles.userId}>@{profile.username}</Text>
                    <Text style={dynamicStyles.bio}>{profile.bio}</Text>

                    {isLoggedIn && (
                        <TouchableOpacity
                            style={dynamicStyles.editBtn}
                            onPress={() => setShowEdit(true)}
                            activeOpacity={0.85}
                        >
                            <Text style={dynamicStyles.editBtnText}>✏️ 프로필 편집</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* 통계 */}
                <View style={dynamicStyles.statsRow}>
                    {stats.map(s => (
                        <View key={s.label} style={dynamicStyles.statCard}>
                            <Text style={{ fontSize: 22, marginBottom: 4 }}>{s.icon}</Text>
                            <Text style={dynamicStyles.statValue}>{s.value}</Text>
                            <Text style={dynamicStyles.statLabel}>{s.label}</Text>
                        </View>
                    ))}
                </View>

                {/* 최근 기록 섹션 */}
                <View style={dynamicStyles.section}>
                    <Text style={dynamicStyles.sectionTitle}>📸 최근 착장</Text>
                    <View style={dynamicStyles.recentGrid}>
                        {/* ⚠️ 데이터 없음 상태 */}
                        <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 10 }}>아직 기록된 착장이 없습니다.</Text>
                    </View>
                </View>

            </ScrollView>

            <EditProfileModal
                visible={showEdit}
                user={profile}
                onClose={() => setShowEdit(false)}
                onSave={(updated) => setProfile(prev => ({ ...prev, ...updated }))}
                colors={colors}
            />
        </View>
    );
}

const getStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 20, paddingVertical: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
    headerTitle: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
    profileCard: { alignItems: 'center', padding: 24, backgroundColor: colors.surface, margin: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
    avatarWrap: { position: 'relative', marginBottom: 12 },
    avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.primary + '40' },
    editAvatarBtn: { position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    nickname: { fontSize: 20, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 },
    userId: { fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
    bio: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 18, marginBottom: 14 },
    editBtn: { backgroundColor: colors.primary, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 9 },
    editBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    statsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 16 },
    statCard: { flex: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    statValue: { fontSize: 18, fontWeight: '800', color: colors.primary },
    statLabel: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
    section: { paddingHorizontal: 16, marginBottom: 24 },
    sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
    recentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    recentCell: { width: '31%', aspectRatio: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 8, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
    settingLabel: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
});

const getEditStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
    cancelBtn: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
    cancelText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
    title: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
    saveBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6 },
    saveText: { color: '#fff', fontSize: 14, fontWeight: '700' },
    section: { marginTop: 8 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
    field: { gap: 6 },
    label: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.4 },
    input: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: colors.textPrimary, backgroundColor: colors.surface },
    inputReadonly: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: colors.background },
    readonlyText: { fontSize: 14, color: colors.textSecondary },
    lockedIcon: { fontSize: 14 },
});
