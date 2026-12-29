import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SurfaceCard } from '@/components/ScreenPrimitives';
import { useTheme } from '@/hooks/use-theme';
import { calculateSavedPercent, formatBytes, getFileSize } from '@/utils/formatters';
import {
  type RecentFileEntry,
  type RecentToolKind,
  clearRecentFiles,
  getRecentFiles,
} from '@/utils/recentFiles';

interface ToolItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  route: '/image-to-pdf' | '/merge-pdf';
}

const TOOLS: ToolItem[] = [
  {
    id: 'img2pdf',
    title: 'Images to PDF',
    subtitle: 'Combine & reorder photos into 1 PDF',
    badge: 'PDF',
    accent: '#EA580C',
    route: '/image-to-pdf',
  },
  {
    id: 'mergepdf',
    title: 'Merge PDFs',
    subtitle: 'Join 2 or more PDF files offline',
    badge: '++',
    accent: '#059669',
    route: '/merge-pdf',
  },
];

const TOOL_LABELS: Record<RecentToolKind, string> = {
  img2pdf: 'Images → PDF',
  mergepdf: 'Merged PDF',
};

function formatTimeAgo(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>([]);

  const loadRecent = useCallback(async () => {
    const items = await getRecentFiles();
    setRecentFiles(items);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRecent();
    }, [loadRecent])
  );

  const handleClearRecent = () => {
    Alert.alert(
      'Clear Recent Files',
      'Remove all entries from your recent files list? Saved files on your device will not be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearRecentFiles();
            setRecentFiles([]);
          },
        },
      ]
    );
  };

  const handleOpenRecent = (entry: RecentFileEntry) => {
    const currentSize = getFileSize(entry.uri);
    if (currentSize <= 0) {
      Alert.alert(
        'File Unavailable',
        'This temporary file is no longer on disk. Please process it again.'
      );
      return;
    }

    router.push({
      pathname: '/result',
      params: {
        uri: entry.uri,
        fileName: entry.name,
        type: entry.type,
        originalSize: String(entry.originalSize),
        outputSize: String(entry.outputSize),
      },
    });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 16, 28) },
      ]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={[styles.brandPill, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.brandPillText, { color: theme.primary }]}>
              100% OFFLINE
            </Text>
          </View>
        </View>
        <Text style={[styles.title, { color: theme.text }]}>Image to PDF</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Convert Images &amp; Merge PDFs Offline
        </Text>
      </View>

      <View style={styles.grid}>
        {TOOLS.map((tool) => (
          <Pressable
            key={tool.id}
            onPress={() => router.push(tool.route)}
            style={({ pressed }) => [
              styles.toolCard,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
                opacity: pressed ? 0.84 : 1,
              },
            ]}>
            <View style={[styles.badgeBox, { backgroundColor: tool.accent }]}>
              <Text style={styles.badgeText}>{tool.badge}</Text>
            </View>
            <Text style={[styles.toolTitle, { color: theme.text }]} numberOfLines={2}>
              {tool.title}
            </Text>
            <Text
              style={[styles.toolSubtitle, { color: theme.textSecondary }]}
              numberOfLines={2}>
              {tool.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.recentHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent Files</Text>
        {recentFiles.length > 0 && (
          <Pressable onPress={handleClearRecent} hitSlop={8}>
            <Text style={[styles.clearText, { color: theme.primary }]}>Clear</Text>
          </Pressable>
        )}
      </View>

      {recentFiles.length === 0 ? (
        <SurfaceCard style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No processed files yet
          </Text>
          <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            Choose a tool above to convert images to PDF or merge existing PDF files.
          </Text>
        </SurfaceCard>
      ) : (
        <View style={styles.recentList}>
          {recentFiles.map((item) => {
            const saved = calculateSavedPercent(item.originalSize, item.outputSize);
            return (
              <Pressable
                key={item.id}
                onPress={() => handleOpenRecent(item)}
                style={({ pressed }) => [
                  styles.recentRow,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <View style={[styles.typeTag, { backgroundColor: theme.warningSoft }]}>
                  <Text style={[styles.typeTagText, { color: theme.warning }]}>PDF</Text>
                </View>

                <View style={styles.recentMeta}>
                  <Text style={[styles.recentName, { color: theme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.recentDetail, { color: theme.textSecondary }]}>
                    {TOOL_LABELS[item.tool]} · {formatBytes(item.originalSize)} →{' '}
                    {formatBytes(item.outputSize)} · {formatTimeAgo(item.timestamp)}
                  </Text>
                </View>

                {saved > 0 && (
                  <View style={[styles.savedBadge, { backgroundColor: theme.successSoft }]}>
                    <Text style={[styles.savedBadgeText, { color: theme.success }]}>
                      -{saved}%
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 22,
  },
  brandRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  brandPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  brandPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 26,
  },
  toolCard: {
    width: '48%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    minHeight: 142,
    justifyContent: 'space-between',
  },
  badgeBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  toolTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  toolSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  clearText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  recentList: {
    gap: 10,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  typeTag: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTagText: {
    fontSize: 12,
    fontWeight: '800',
  },
  recentMeta: {
    flex: 1,
  },
  recentName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  recentDetail: {
    fontSize: 12,
  },
  savedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  savedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
