import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, FlatList, Dimensions, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';

const { width: W } = Dimensions.get('window');

// ⚠️ [DEV ONLY] 더미 댓글 데이터 — TODO: API 연동 후 교체
const DUMMY_COMMENTS = [
    { id: 'c1', user: 'style_fan', text: '너무 이쁘다! 어디서 사셨어요?', time: '5분 전' },
    { id: 'c2', user: 'fashion_kr', text: '색 조합이 진짜 좋네요 👍', time: '12분 전' },
    { id: 'c3', user: 'daily_ootd', text: '저도 비슷한 거 입었는데 ㅋㅋ', time: '28분 전' },
];

export default function PostDetailScreen({ route, navigation }) {
    const { post } = route.params;
    const insets = useSafeAreaInsets();
    const { isLoggedIn } = useAuth();

    const [liked, setLiked] = useState(false);
    const [likeCount, setLikeCount] = useState(post?.likes ?? 42);
    const [comments, setComments] = useState(DUMMY_COMMENTS);
    const [commentText, setCommentText] = useState('');
    const [showClothTags, setShowClothTags] = useState(false);
    const [showAllTags, setShowAllTags] = useState(false);

    // ⚠️ [DEV ONLY] 더미 옷 태그 — TODO: 실제 옷장 태그 연동
    const clothTags = ['상의: 화이트 린넨 셔츠', '하의: 베이지 와이드 팬츠', '신발: 화이트 스니커즈', '가방: 미니 크로스백'];
    const textTags = post?.tags ?? ['#데일리룩', '#OOTD', '#봄코디', '#캐주얼', '#미니멀'];
    const visibleTags = showAllTags ? textTags : textTags.slice(0, 3);

    const handleLike = () => {
        if (!isLoggedIn) { Alert.alert('로그인 필요', '좋아요를 누르려면 로그인이 필요합니다.'); return; }
        setLiked(v => !v);
        setLikeCount(c => liked ? c - 1 : c + 1);
    };

    const handleFollow = () => {
        if (!isLoggedIn) { Alert.alert('로그인 필요', '팔로우를 하려면 로그인이 필요합니다.'); return; }
        Alert.alert('팔로우', '팔로우 상태가 변경되었습니다.');
    };

    const handleBookmark = () => {
        if (!isLoggedIn) { Alert.alert('로그인 필요', '북마크를 하려면 로그인이 필요합니다.'); return; }
        Alert.alert('북마크', '북마크 상태가 변경되었습니다.');
    };

    const handleComment = () => {
        if (!isLoggedIn) { Alert.alert('로그인 필요', '댓글을 작성하려면 로그인이 필요합니다.'); return; }
        if (!commentText.trim()) return;
        setComments(prev => [{
            id: `c${Date.now()}`, user: '나', text: commentText.trim(), time: '방금 전',
        }, ...prev]);
        setCommentText('');
    };

    return (
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
            {/* 헤더 */}
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>게시물</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* 유저 정보 */}
                <TouchableOpacity
                    style={styles.userRow}
                    onPress={() => navigation.navigate('UserFeed', { username: post?.username ?? 'user' })}
                    activeOpacity={0.8}
                >
                    <View style={[styles.avatar, { backgroundColor: post?.color ?? COLORS.primaryLight }]}>
                        <Text style={{ fontSize: 18 }}>👤</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.username}>{post?.username ?? 'user'}</Text>
                        <Text style={styles.timeAgo}>방금 전 · 탭하면 프로필 보기</Text>
                    </View>
                    <TouchableOpacity style={styles.followBtn} onPress={handleFollow}><Text style={styles.followText}>팔로우</Text></TouchableOpacity>
                </TouchableOpacity>

                {/* 이미지 */}
                <View style={[styles.imgBox, { backgroundColor: post?.color ?? '#ddd' }]}>
                    <Text style={{ fontSize: 72 }}>👗</Text>
                </View>

                {/* 액션 버튼 */}
                <View style={styles.actions}>
                    <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
                        <Text style={{ fontSize: 24 }}>{liked ? '❤️' : '🤍'}</Text>
                        <Text style={styles.actionCount}>{likeCount}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn}>
                        <Text style={{ fontSize: 24 }}>💬</Text>
                        <Text style={styles.actionCount}>{comments.length}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn} onPress={handleBookmark}>
                        <Text style={{ fontSize: 24 }}>🔖</Text>
                    </TouchableOpacity>
                </View>

                {/* 캡션 & 텍스트 태그 */}
                <View style={styles.captionSection}>
                    <Text style={styles.caption}>
                        <Text style={styles.username}>{post?.username ?? 'user'} </Text>
                        {post?.caption ?? '오늘 코디 공유해요 ☀️'}
                    </Text>
                    <View style={styles.tagRow}>
                        {visibleTags.map((t, i) => (
                            <View key={i} style={styles.tagPill}><Text style={styles.tagText}>{t}</Text></View>
                        ))}
                        {!showAllTags && textTags.length > 3 && (
                            <TouchableOpacity onPress={() => setShowAllTags(true)}>
                                <Text style={styles.moreTagText}>+{textTags.length - 3} 더보기</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* 옷 태그 (접힘 기본) */}
                <View style={styles.clothTagSection}>
                    <TouchableOpacity style={styles.clothTagToggle} onPress={() => setShowClothTags(v => !v)}>
                        <Text style={styles.clothTagToggleText}>
                            👗 착용 옷 태그 {showClothTags ? '접기 ▲' : '보기 ▼'}
                        </Text>
                    </TouchableOpacity>
                    {showClothTags && (
                        <View style={styles.clothTagList}>
                            {clothTags.map((t, i) => (
                                <Text key={i} style={styles.clothTagItem}>• {t}</Text>
                            ))}
                        </View>
                    )}
                </View>

                {/* 댓글 목록 */}
                <View style={styles.commentSection}>
                    <Text style={styles.commentTitle}>댓글 {comments.length}개</Text>
                    {comments.map(c => (
                        <View key={c.id} style={styles.commentRow}>
                            <View style={styles.commentAvatar}><Text>😊</Text></View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.commentUser}>{c.user}</Text>
                                <Text style={styles.commentText}>{c.text}</Text>
                                <Text style={styles.commentTime}>{c.time}</Text>
                            </View>
                        </View>
                    ))}
                </View>
                <View style={{ height: 80 }} />
            </ScrollView>

            {/* 댓글 입력바 */}
            <View style={[styles.commentInput, { paddingBottom: insets.bottom + 8 }]}>
                <TextInput
                    style={styles.commentField}
                    placeholder={isLoggedIn ? '댓글을 입력하세요...' : '로그인 후 댓글을 작성하세요'}
                    placeholderTextColor={COLORS.textLight}
                    value={commentText}
                    onChangeText={setCommentText}
                    editable={isLoggedIn}
                />
                <TouchableOpacity style={styles.sendBtn} onPress={handleComment}>
                    <Text style={styles.sendText}>전송</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    backText: { fontSize: 22, color: COLORS.primary },
    headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
    userRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10, backgroundColor: COLORS.surface },
    avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    username: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
    timeAgo: { fontSize: 11, color: COLORS.textLight },
    followBtn: { borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 5 },
    followText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
    imgBox: { width: W, height: W, alignItems: 'center', justifyContent: 'center' },
    actions: { flexDirection: 'row', gap: 20, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.surface },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    actionCount: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
    captionSection: { padding: 14, backgroundColor: COLORS.surface },
    caption: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 18, marginBottom: 8 },
    tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tagPill: { backgroundColor: COLORS.primaryLight + '22', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
    tagText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
    moreTagText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600', paddingVertical: 4 },
    clothTagSection: { margin: 12, borderRadius: 12, overflow: 'hidden', backgroundColor: COLORS.surface },
    clothTagToggle: { flexDirection: 'row', padding: 14, alignItems: 'center' },
    clothTagToggleText: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
    clothTagList: { paddingHorizontal: 14, paddingBottom: 12, gap: 6 },
    clothTagItem: { fontSize: 13, color: COLORS.textSecondary },
    commentSection: { padding: 14, backgroundColor: COLORS.surface },
    commentTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 12 },
    commentRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    commentAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primaryLight + '33', alignItems: 'center', justifyContent: 'center' },
    commentUser: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
    commentText: { fontSize: 13, color: COLORS.textPrimary, marginTop: 2 },
    commentTime: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
    commentInput: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 8 },
    commentField: { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, color: COLORS.textPrimary, backgroundColor: COLORS.background },
    sendBtn: { backgroundColor: COLORS.primary, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9 },
    sendText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
