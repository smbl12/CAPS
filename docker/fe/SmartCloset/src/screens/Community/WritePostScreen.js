import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput,
    ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';

export default function WritePostScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { isLoggedIn, user } = useAuth();

    const [caption, setCaption] = useState('');
    const [tagInput, setTagInput] = useState('');
    const [tags, setTags] = useState([]);
    const [clothTags, setClothTags] = useState([]);
    const [clothInput, setClothInput] = useState('');

    const addTag = () => {
        const t = tagInput.trim().replace(/^#*/, '#');
        if (!t || t === '#' || tags.includes(t)) return;
        setTags(prev => [...prev, t]);
        setTagInput('');
    };
    const removeTag = (i) => setTags(prev => prev.filter((_, j) => j !== i));
    const removeClothTag = (i) => setClothTags(prev => prev.filter((_, j) => j !== i));
    const addClothTag = () => {
        if (!clothInput.trim()) return;
        setClothTags(prev => [...prev, clothInput.trim()]);
        setClothInput('');
    };

    const handlePost = () => {
        if (!isLoggedIn) { Alert.alert('로그인 필요', '게시물을 작성하려면 로그인이 필요합니다.'); return; }
        if (!caption.trim()) { Alert.alert('오류', '내용을 입력해주세요.'); return; }
        // TODO: API 연동 — 이미지와 함께 서버에 업로드
        Alert.alert('게시 완료', '게시물이 업로드되었습니다.', [
            { text: '확인', onPress: () => navigation.goBack() },
        ]);
    };

    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.cancelText}>취소</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>새 게시물</Text>
                <TouchableOpacity onPress={handlePost} style={styles.postBtn}>
                    <Text style={styles.postBtnText}>게시</Text>
                </TouchableOpacity>
            </View>

            <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
                {/* 사진 선택 */}
                {/* TODO: expo-image-picker 연동 후 실제 이미지 업로드로 교체 */}
                <TouchableOpacity style={styles.photoBox} activeOpacity={0.8}
                    onPress={() => Alert.alert('준비 중', '사진 선택 기능은 expo-image-picker 연동 예정입니다.')}>
                    <Text style={{ fontSize: 40 }}>📷</Text>
                    <Text style={styles.photoText}>사진 추가</Text>
                    <Text style={styles.photoSub}>탭하여 갤러리에서 선택</Text>
                </TouchableOpacity>

                {/* 캡션 */}
                <Text style={styles.label}>내용 작성</Text>
                <TextInput
                    style={styles.captionInput}
                    placeholder="오늘의 코디를 소개해주세요..."
                    placeholderTextColor={COLORS.textLight}
                    value={caption}
                    onChangeText={setCaption}
                    multiline
                    maxLength={500}
                />
                <Text style={styles.charCount}>{caption.length}/500</Text>

                {/* 텍스트 태그 */}
                <Text style={styles.label}>태그</Text>
                <View style={styles.tagInputRow}>
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="#태그 입력"
                        placeholderTextColor={COLORS.textLight}
                        value={tagInput}
                        onChangeText={setTagInput}
                        onSubmitEditing={addTag}
                        returnKeyType="done"
                    />
                    <TouchableOpacity style={styles.addBtn} onPress={addTag}>
                        <Text style={styles.addBtnText}>추가</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.tagRow}>
                    {tags.map((t, i) => (
                        <TouchableOpacity key={i} style={styles.tagChip} onPress={() => removeTag(i)}>
                            <Text style={styles.tagChipText}>{t} ✕</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* 옷 태그 */}
                <Text style={styles.label}>👗 착용 옷 태그 <Text style={{ color: COLORS.textLight, fontSize: 12 }}>(선택)</Text></Text>
                <View style={styles.tagInputRow}>
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="예: 상의 - 화이트 린넨 셔츠"
                        placeholderTextColor={COLORS.textLight}
                        value={clothInput}
                        onChangeText={setClothInput}
                        onSubmitEditing={addClothTag}
                        returnKeyType="done"
                    />
                    <TouchableOpacity style={styles.addBtn} onPress={addClothTag}>
                        <Text style={styles.addBtnText}>추가</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.tagRow}>
                    {clothTags.map((t, i) => (
                        <TouchableOpacity key={i} style={[styles.tagChip, { backgroundColor: COLORS.primaryLight + '22' }]} onPress={() => removeClothTag(i)}>
                            <Text style={styles.tagChipText}>{t} ✕</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    cancelText: { fontSize: 15, color: COLORS.textSecondary },
    headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
    postBtn: { backgroundColor: COLORS.primary, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 7 },
    postBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
    container: { flex: 1, backgroundColor: COLORS.background },
    photoBox: { height: 200, borderRadius: 16, borderWidth: 2, borderColor: COLORS.border, borderStyle: 'dashed', backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 24, gap: 6 },
    photoText: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
    photoSub: { fontSize: 12, color: COLORS.textSecondary },
    label: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 8, marginTop: 20 },
    captionInput: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12, padding: 14, fontSize: 14, color: COLORS.textPrimary, backgroundColor: COLORS.surface, minHeight: 100, textAlignVertical: 'top' },
    charCount: { fontSize: 11, color: COLORS.textLight, textAlign: 'right', marginTop: 4 },
    input: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: COLORS.textPrimary, backgroundColor: COLORS.surface },
    tagInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    addBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11 },
    addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    tagChip: { backgroundColor: COLORS.primaryLight + '33', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
    tagChipText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
});
