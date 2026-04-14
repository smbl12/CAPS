import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, FlatList, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

// ⚠️ [DEV ONLY] 더미 데이터 — 빈 배열로 초기화
const DUMMY_FOLLOWERS = [];
const DUMMY_FOLLOWING = [];

const PRIVACY_OPTIONS = [
    { key: 'public', label: '전체 공개', sub: '모든 사람이 내 피드를 볼 수 있어요', icon: '🌐' },
    { key: 'followers', label: '팔로워만', sub: '나를 팔로우한 사람만 볼 수 있어요', icon: '👥' },
    { key: 'friends', label: '친구만', sub: '내가 팔로우한 사람만 볼 수 있어요', icon: '🤝' },
    { key: 'private', label: '나만 보기', sub: '나 혼자만 볼 수 있어요', icon: '🔒' },
];

function UserRow({ item, onToggle, isFollowerTab, onPressUser }) {
    return (
        <View style={uStyles.row}>
            <TouchableOpacity 
                style={uStyles.userInfoArea} 
                onPress={() => onPressUser(item)}
                activeOpacity={0.7}
            >
                <View style={uStyles.avatar}>
                    <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={uStyles.name}>{item.name}</Text>
                    <Text style={uStyles.username}>@{item.username}</Text>
                </View>
            </TouchableOpacity>
            {isFollowerTab ? (
                <TouchableOpacity
                    style={[uStyles.followBtn, uStyles.followingBtn]}
                    onPress={() => onToggle(item.id)}
                    activeOpacity={0.85}
                >
                    <Text style={[uStyles.followText, { color: COLORS.error }]}>삭제</Text>
                </TouchableOpacity>
            ) : (
                <TouchableOpacity
                    style={[uStyles.followBtn, item.following && uStyles.followingBtn]}
                    onPress={() => onToggle(item.id)}
                    activeOpacity={0.85}
                >
                    <Text style={[uStyles.followText, item.following && { color: COLORS.textSecondary }]}>
                        {item.following ? '팔로잉 ✓' : '팔로우'}
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

export default function CommunityManageScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const [tab, setTab] = useState(0); // 0: 팔로워, 1: 팔로잉, 2: 피드 설정, 3: 열람 권한
    const [followers, setFollowers] = useState(DUMMY_FOLLOWERS);
    const [following, setFollowing] = useState(DUMMY_FOLLOWING);
    const [privacy, setPrivacy] = useState('public');
    const [followerPrivacy, setFollowerPrivacy] = useState('public');
    const [followingPrivacy, setFollowingPrivacy] = useState('public');

    const removeFollower = (id) => {
        Alert.alert('팔로워 삭제', '이 유저를 팔로워에서 삭제하시겠어요? 상대방에게는 알림이 가지 않습니다.', [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => setFollowers(prev => prev.filter(u => u.id !== id)) },
        ]);
    };

    const toggleFollowing = (id) => {
        Alert.alert('언팔로우', '이 유저를 언팔로우 하시겠어요?', [
            { text: '취소', style: 'cancel' },
            { text: '언팔로우', style: 'destructive', onPress: () => setFollowing(prev => prev.filter(u => u.id !== id)) },
        ]);
    };

    const TABS = [`팔로워\n${followers.length}`, `팔로잉\n${following.length}`, '피드\n설정', '열람\n권한'];

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>커뮤니티 관리</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* 탭 */}
            <View style={styles.tabRow}>
                {TABS.map((t, i) => (
                    <TouchableOpacity
                        key={i}
                        style={[styles.tabBtn, tab === i && styles.tabBtnActive]}
                        onPress={() => setTab(i)}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.tabText, tab === i && styles.tabTextActive]}>{t}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {tab === 0 && (
                <FlatList
                    data={followers}
                    keyExtractor={u => u.id}
                    contentContainerStyle={{ padding: 16, gap: 10 }}
                    renderItem={({ item }) => (
                        <UserRow 
                            item={item} 
                            onToggle={removeFollower} 
                            isFollowerTab={true} 
                            onPressUser={(u) => navigation.navigate('UserFeed', { username: u.username })}
                        />
                    )}
                    ListEmptyComponent={<Text style={styles.empty}>팔로워가 없어요</Text>}
                />
            )}

            {tab === 1 && (
                <FlatList
                    data={following}
                    keyExtractor={u => u.id}
                    contentContainerStyle={{ padding: 16, gap: 10 }}
                    renderItem={({ item }) => (
                        <UserRow 
                            item={item} 
                            onToggle={toggleFollowing} 
                            isFollowerTab={false} 
                            onPressUser={(u) => navigation.navigate('UserFeed', { username: u.username })}
                        />
                    )}
                    ListEmptyComponent={<Text style={styles.empty}>팔로잉 중인 유저가 없어요</Text>}
                />
            )}

            {tab === 2 && (
                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 10 }}>
                    <Text style={styles.sectionLabel}>내 피드 공개 범위</Text>
                    {PRIVACY_OPTIONS.map(opt => (
                        <TouchableOpacity
                            key={opt.key}
                            style={[styles.privacyCard, privacy === opt.key && styles.privacyCardActive]}
                            onPress={() => setPrivacy(opt.key)}
                            activeOpacity={0.85}
                        >
                            <Text style={{ fontSize: 26, marginRight: 14 }}>{opt.icon}</Text>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.privacyLabel, privacy === opt.key && { color: COLORS.primary }]}>
                                    {opt.label}
                                </Text>
                                <Text style={styles.privacySub}>{opt.sub}</Text>
                            </View>
                            {privacy === opt.key && <Text style={{ color: COLORS.primary, fontWeight: '800' }}>✓</Text>}
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                        style={styles.savePrivacyBtn}
                        onPress={() => Alert.alert('저장됨', '피드 공개 설정이 변경되었습니다.')}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.savePrivacyText}>설정 저장</Text>
                    </TouchableOpacity>
                </ScrollView>
            )}

            {tab === 3 && (
                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 20 }}>
                    <View>
                        <Text style={styles.sectionLabel}>팔로워 목록 열람 권한</Text>
                        <View style={{ gap: 10, marginTop: 10 }}>
                            {PRIVACY_OPTIONS.map(opt => (
                                <TouchableOpacity
                                    key={`follower-${opt.key}`}
                                    style={[styles.smallPrivacyCard, followerPrivacy === opt.key && styles.smallPrivacyCardActive]}
                                    onPress={() => setFollowerPrivacy(opt.key)}
                                    activeOpacity={0.85}
                                >
                                    <Text style={{ fontSize: 18, marginRight: 10 }}>{opt.icon}</Text>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.smallPrivacyLabel, followerPrivacy === opt.key && { color: COLORS.primary }]}>{opt.label}</Text>
                                    </View>
                                    {followerPrivacy === opt.key && <Text style={{ color: COLORS.primary, fontWeight: '800' }}>✓</Text>}
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <View>
                        <Text style={styles.sectionLabel}>팔로잉 목록 열람 권한</Text>
                        <View style={{ gap: 10, marginTop: 10 }}>
                            {PRIVACY_OPTIONS.map(opt => (
                                <TouchableOpacity
                                    key={`following-${opt.key}`}
                                    style={[styles.smallPrivacyCard, followingPrivacy === opt.key && styles.smallPrivacyCardActive]}
                                    onPress={() => setFollowingPrivacy(opt.key)}
                                    activeOpacity={0.85}
                                >
                                    <Text style={{ fontSize: 18, marginRight: 10 }}>{opt.icon}</Text>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.smallPrivacyLabel, followingPrivacy === opt.key && { color: COLORS.primary }]}>{opt.label}</Text>
                                    </View>
                                    {followingPrivacy === opt.key && <Text style={{ color: COLORS.primary, fontWeight: '800' }}>✓</Text>}
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <TouchableOpacity
                        style={styles.savePrivacyBtn}
                        onPress={() => Alert.alert('저장됨', '열람 권한 설정이 변경되었습니다.')}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.savePrivacyText}>설정 저장</Text>
                    </TouchableOpacity>
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    backText: { fontSize: 22, color: COLORS.primary },
    headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
    tabRow: { flexDirection: 'row', backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    tabBtn: { flex: 1, paddingVertical: 13, alignItems: 'center' },
    tabBtnActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.primary },
    tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, textAlign: 'center', lineHeight: 18 },
    tabTextActive: { color: COLORS.primary, fontWeight: '800' },
    empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 14 },
    sectionLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
    privacyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: COLORS.border },
    privacyCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '08' },
    privacyLabel: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 2 },
    privacySub: { fontSize: 12, color: COLORS.textSecondary },
    smallPrivacyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 12, padding: 12, borderWidth: 1.5, borderColor: COLORS.border },
    smallPrivacyCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '08' },
    smallPrivacyLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    savePrivacyBtn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
    savePrivacyText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});

const uStyles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderRadius: 14, paddingRight: 14, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
    userInfoArea: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 14 },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary + '20', alignItems: 'center', justifyContent: 'center' },
    name: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    username: { fontSize: 12, color: COLORS.textSecondary },
    followBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 7 },
    followingBtn: { backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border },
    followText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
