import React, { useState, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    TextInput, FlatList, KeyboardAvoidingView, Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

export default function MessageScreen({ navigation, route }) {
    const insets = useSafeAreaInsets();
    const { username = '알 수 없는 사용자' } = route.params ?? {};
    
    // 단순 더미 메시지 상태관리 — 빈 배열로 초기화
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const flatListRef = useRef(null);

    const sendMessage = () => {
        if (!inputText.trim()) return;
        const newMsg = {
            id: Date.now().toString(),
            text: inputText.trim(),
            isMine: true,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages([...messages, newMsg]);
        setInputText('');
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    };

    const renderItem = ({ item }) => (
        <View style={[styles.msgRow, item.isMine ? styles.myMsgRow : styles.otherMsgRow]}>
            {!item.isMine && (
                <View style={styles.avatar}>
                    <Text style={{ fontSize: 18 }}>😎</Text>
                </View>
            )}
            <View style={item.isMine ? styles.myMsgContent : styles.otherMsgContent}>
                <View style={[styles.bubble, item.isMine ? styles.myBubble : styles.otherBubble]}>
                    <Text style={[styles.msgText, item.isMine && styles.myMsgText]}>{item.text}</Text>
                </View>
                <Text style={styles.timeText}>{item.time}</Text>
            </View>
        </View>
    );

    return (
        <KeyboardAvoidingView 
            style={[styles.container, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Text style={styles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{username}</Text>
                <View style={{ width: 60 }} />
            </View>

            <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={item => item.id}
                renderItem={renderItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            />

            <View style={styles.inputArea}>
                <View style={styles.inputContainer}>
                    <TextInput
                        style={styles.input}
                        placeholder="메시지를 입력하세요..."
                        placeholderTextColor={COLORS.textLight}
                        value={inputText}
                        onChangeText={setInputText}
                        multiline
                        maxLength={500}
                    />
                    <TouchableOpacity 
                        style={[styles.sendBtn, !inputText.trim() && { opacity: 0.5 }]} 
                        onPress={sendMessage}
                        disabled={!inputText.trim()}
                    >
                        <Text style={styles.sendText}>전송</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    backBtn: { width: 60 },
    backText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
    headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
    listContent: { padding: 16, gap: 12 },
    msgRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 },
    myMsgRow: { justifyContent: 'flex-end' },
    otherMsgRow: { justifyContent: 'flex-start' },
    avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary + '22', alignItems: 'center', justifyContent: 'center', marginRight: 8, marginBottom: 16 },
    myMsgContent: { alignItems: 'flex-end', maxWidth: '75%' },
    otherMsgContent: { alignItems: 'flex-start', maxWidth: '75%' },
    bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
    myBubble: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
    otherBubble: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderBottomLeftRadius: 4 },
    msgText: { fontSize: 14, color: COLORS.textPrimary, lineHeight: 20 },
    myMsgText: { color: '#fff' },
    timeText: { fontSize: 10, color: COLORS.textLight, marginTop: 4, marginHorizontal: 4 },
    inputArea: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
    inputContainer: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: COLORS.background, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.border, paddingLeft: 16, paddingRight: 6, paddingVertical: 6 },
    input: { flex: 1, maxHeight: 100, minHeight: 36, fontSize: 14, color: COLORS.textPrimary, paddingTop: 8, paddingBottom: 8 },
    sendBtn: { backgroundColor: COLORS.primary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginLeft: 8, bottom: 2, justifyContent: 'center' },
    sendText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
