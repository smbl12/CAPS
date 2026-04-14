import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

// Screens
import HomeScreen from '../screens/Home/HomeScreen';
import ClosetScreen from '../screens/Closet/ClosetScreen';
import CommunityScreen from '../screens/Community/CommunityScreen';
import MyPageScreen from '../screens/MyPage/MyPageScreen';

// 커스텀 탭바
import CustomTabBar from './CustomTabBar';

const Tab = createBottomTabNavigator();

export default function BottomTabNavigator() {
    return (
        <Tab.Navigator
            // 커스텀 탭바 주입
            tabBar={(props) => <CustomTabBar {...props} />}
            screenOptions={{ headerShown: false }}
            // 탭 순서: 왼쪽(Home, Community) → 가운데(Closet FAB) → 오른쪽(MyPage)
            initialRouteName="Home"
        >
            <Tab.Screen name="Home" component={HomeScreen} />
            <Tab.Screen name="Community" component={CommunityScreen} />
            <Tab.Screen name="Closet" component={ClosetScreen} />
            <Tab.Screen name="MyPage" component={MyPageScreen} />
        </Tab.Navigator>
    );
}
