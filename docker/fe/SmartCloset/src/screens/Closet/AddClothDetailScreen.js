import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Image,
    TextInput, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

export default function AddClothDetailScreen({ route, navigation }) {
    const { imageUri } = route.params;
    const insets = useSafeAreaInsets();
    
    const [step, setStep] = useState(0); // 0: 분석 중, 1: 결과 확인
    const [name, setName] = useState('');
    const [part, setPart] = useState('top');
    const [tags, setTags] = useState([]);

    useEffect(() => {
        // 모의 AI 분석 딜레이
        const timer = setTimeout(() => {
            setName('추천 옷 이름');
            setPart('top');
            setTags(['#캐주얼', '#봄', '#편안함']);
            setStep(1);
        }, 2500);
        return () => clearTimeout(timer);
    }, []);

    const handleSave = () => {
        Alert.alert('저장 완료', '옷장에 성공적으로 추가되었습니다!', [
            { text: '확인', onPress: () => navigation.goBack() }
        ]);
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>새 옷 등록</Text>
                <View style={{ width: 40 }} />
            </View>

            {step === 0 ? (
                <View style={styles.loadingWrap}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                    <Text style={styles.loadingTitle}>사진 분석 중...</Text>
                    <Text style={styles.loadingSub}>AI가 옷의 종류와 특징을 파악하고 있어요.</Text>
                </View>
            ) : (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}>
                    <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                    
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>옷 이름</Text>
                        <TextInput 
                            style={styles.input}
                            value={name}
                            onChangeText={setName}
                            placeholder="예: 검정색 반팔 티셔츠"
                        />
                    </View>

                    <View style={styles.formGroup}>
                        <Text style={styles.label}>분류</Text>
                        <View style={styles.chipRow}>
                            {['top', 'bottom', 'outer', 'shoes', 'acc'].map(p => (
                                <TouchableOpacity 
                                    key={p} 
                                    style={[styles.chip, part === p && styles.chipActive]}
                                    onPress={() => setPart(p)}
                                >
                                    <Text style={[styles.chipText, part === p && { color: '#fff' }]}>
                                        {p === 'top' ? '상의' : p === 'bottom' ? '하의' : p === 'outer' ? '아우터' : p === 'shoes' ? '신발' : '기타'}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <View style={styles.formGroup}>
                        <Text style={styles.label}>AI 분석 태그 (수정 가능)</Text>
                        <View style={styles.chipRow}>
                            {tags.map((t, i) => (
                                <TouchableOpacity key={i} style={[styles.chip, styles.chipActive]}>
                                    <Text style={[styles.chipText, { color: '#fff' }]}>{t} ✕</Text>
                                </TouchableOpacity>
                            ))}
                            <TouchableOpacity style={[styles.chip, { borderStyle: 'dashed' }]}>
                                <Text style={styles.chipText}>+ 태그 추가</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                        <Text style={styles.saveBtnText}>내 옷장에 저장하기</Text>
                    </TouchableOpacity>
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    backBtn: { width: 40, height: 40, justifyContent: 'center' },
    backText: { fontSize: 16, color: COLORS.primary, fontWeight: '600' },
    headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
    loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    loadingTitle: { fontSize: 18, fontWeight: '800', color: COLORS.primary, marginTop: 16, marginBottom: 8 },
    loadingSub: { fontSize: 13, color: COLORS.textSecondary },
    imagePreview: { width: '100%', height: 300, borderRadius: 16, marginBottom: 20, backgroundColor: '#eee' },
    formGroup: { marginBottom: 20 },
    label: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 10 },
    input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: COLORS.textPrimary },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
    chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
    saveBtn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 10, marginBottom: 40 },
    saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
