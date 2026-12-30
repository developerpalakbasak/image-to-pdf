import { Directory, File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton, SurfaceCard } from '@/components/ScreenPrimitives';
import { useInterstitialAd } from '@/components/ads/useInterstitialAd';
import { useTheme } from '@/hooks/use-theme';
import { calculateSavedPercent, formatBytes, getFileSize } from '@/utils/formatters';

export default function ResultScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{
    uri?: string;
    fileName?: string;
    type?: 'pdf';
    originalSize?: string;
    outputSize?: string;
    extraInfo?: string;
  }>();

  const { maybeShowInterstitial } = useInterstitialAd();
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);

  const uri = params.uri ?? '';
  const fileName = params.fileName ?? 'document.pdf';
  const originalSize = Number(params.originalSize ?? 0);
  const outputSize = Number(params.outputSize ?? 0) || getFileSize(uri);
  const savedPercent = calculateSavedPercent(originalSize, outputSize);

  const handleSaveToDevice = async () => {
    if (!uri) {
      Alert.alert('Missing File', 'No output file was found to save.');
      return;
    }

    setSaving(true);
    try {
      const pickedDir = await Directory.pickDirectoryAsync();
      const srcFile = new File(uri);
      if (!srcFile.exists) {
        Alert.alert('File Missing', 'The generated PDF could not be found.');
        return;
      }
      const bytes = await srcFile.bytes();
      const targetFile = pickedDir.createFile(fileName, 'application/pdf');
      await targetFile.write(bytes);
      await maybeShowInterstitial();
      Alert.alert('PDF Saved', `${fileName} was saved to your chosen folder.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to save file.';
      // Android SAF picker throws or cancels if user backs out
      if (!message.toLowerCase().includes('cancel')) {
        Alert.alert('Save Failed', message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (!uri) {
      Alert.alert('Missing File', 'No output file was found to share.');
      return;
    }

    setSharing(true);
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Sharing Unavailable', 'Sharing is not supported on this device.');
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Share ${fileName}`,
      });
      await maybeShowInterstitial();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to share file.';
      Alert.alert('Share Failed', message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <SurfaceCard style={styles.previewCard}>
        <View style={[styles.pdfPreview, { backgroundColor: theme.warningSoft }]}>
          <Text style={[styles.pdfBadge, { color: theme.warning }]}>PDF READY</Text>
          <Text style={[styles.pdfTitle, { color: theme.text }]} numberOfLines={2}>
            {fileName}
          </Text>
        </View>
        <Text style={[styles.fileName, { color: theme.text }]} numberOfLines={1}>
          {fileName}
        </Text>
        {params.extraInfo ? (
          <Text style={[styles.extraInfo, { color: theme.textSecondary }]}>
            {params.extraInfo}
          </Text>
        ) : null}
      </SurfaceCard>

      <SurfaceCard style={styles.statsCard}>
        <View style={styles.statRow}>
          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Original Size</Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {formatBytes(originalSize)}
            </Text>
          </View>

          <Text style={[styles.arrow, { color: theme.textSecondary }]}>→</Text>

          <View style={styles.statCol}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>New Size</Text>
            <Text style={[styles.statValue, { color: theme.primary }]}>
              {formatBytes(outputSize)}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.savingsBanner,
            {
              backgroundColor: savedPercent > 0 ? theme.successSoft : theme.primarySoft,
            },
          ]}>
          <Text
            style={[
              styles.savingsText,
              { color: savedPercent > 0 ? theme.success : theme.primary },
            ]}>
            {savedPercent > 0
              ? `${savedPercent}% smaller (${formatBytes(Math.max(0, originalSize - outputSize))} saved)`
              : `Output ready (${formatBytes(outputSize)})`}
          </Text>
        </View>
      </SurfaceCard>

      <View style={styles.actions}>
        <ActionButton
          label="Save PDF to Folder"
          onPress={handleSaveToDevice}
          loading={saving}
        />
        <ActionButton
          label="Share File"
          onPress={handleShare}
          variant="secondary"
          loading={sharing}
        />
        <ActionButton
          label="Back to Home"
          onPress={() => router.replace('/')}
          variant="outline"
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 32,
  },
  previewCard: {
    alignItems: 'center',
  },
  pdfPreview: {
    width: '100%',
    height: 150,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginBottom: 12,
  },
  pdfBadge: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
  },
  pdfTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
  },
  extraInfo: {
    fontSize: 12,
    marginTop: 4,
  },
  statsCard: {
    gap: 14,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  arrow: {
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: 8,
  },
  savingsBanner: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  savingsText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    gap: 10,
  },
});
