import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ActionButton, SurfaceCard } from '@/components/ScreenPrimitives';
import { useTheme } from '@/hooks/use-theme';
import { formatBytes, getFileSize } from '@/utils/formatters';
import { mergePdfs } from '@/utils/pdfBuilder';
import { addRecentFile } from '@/utils/recentFiles';

interface SelectedPdfItem {
  id: string;
  uri: string;
  name: string;
  size: number;
}

export default function MergePdfScreen() {
  const theme = useTheme();
  const [pdfs, setPdfs] = useState<SelectedPdfItem[]>([]);
  const [processing, setProcessing] = useState(false);

  const handlePickPdfs = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const valid: SelectedPdfItem[] = [];
      for (let i = 0; i < result.assets.length; i++) {
        const asset = result.assets[i];
        const size = asset.size ?? getFileSize(asset.uri);
        if (size <= 0) {
          Alert.alert('Invalid PDF', `"${asset.name}" could not be read.`);
          continue;
        }
        valid.push({
          id: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
          uri: asset.uri,
          name: asset.name,
          size,
        });
      }

      if (valid.length > 0) {
        setPdfs((prev) => [...prev, ...valid]);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to pick PDF files.';
      Alert.alert('Picker Error', message);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pdfs.length) return;
    setPdfs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setPdfs((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMerge = async () => {
    if (pdfs.length < 2) {
      Alert.alert('Need 2+ PDFs', 'Select at least 2 PDF files to merge.');
      return;
    }

    setProcessing(true);
    try {
      const res = await mergePdfs(
        pdfs.map((p) => ({
          uri: p.uri,
          name: p.name,
          size: p.size,
        }))
      );

      await addRecentFile({
        name: res.fileName,
        type: 'pdf',
        tool: 'mergepdf',
        originalSize: res.originalSize,
        outputSize: res.outputSize,
        uri: res.uri,
      });

      router.push({
        pathname: '/result',
        params: {
          uri: res.uri,
          fileName: res.fileName,
          type: 'pdf',
          originalSize: String(res.originalSize),
          outputSize: String(res.outputSize),
          extraInfo: `${pdfs.length} PDFs merged · ${res.pageCount} total pages`,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF merge failed.';
      Alert.alert('Merge Error', message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <ActionButton
        label={pdfs.length === 0 ? 'Select PDF Files' : '+ Add More PDFs'}
        onPress={handlePickPdfs}
        variant={pdfs.length === 0 ? 'primary' : 'secondary'}
        disabled={processing}
      />

      {pdfs.length === 0 ? (
        <SurfaceCard style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Select 2 or more PDFs
          </Text>
          <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
            Combine documents in any order 100% offline on your device.
          </Text>
        </SurfaceCard>
      ) : (
        <View style={styles.list}>
          {pdfs.map((item, idx) => (
            <SurfaceCard key={item.id} style={styles.itemCard}>
              <View style={[styles.pdfTag, { backgroundColor: theme.warningSoft }]}>
                <Text style={[styles.pdfTagText, { color: theme.warning }]}>PDF</Text>
              </View>
              <View style={styles.itemMeta}>
                <Text style={[styles.itemName, { color: theme.text }]} numberOfLines={1}>
                  {idx + 1}. {item.name}
                </Text>
                <Text style={[styles.itemDetail, { color: theme.textSecondary }]}>
                  {formatBytes(item.size)}
                </Text>
              </View>
              <View style={styles.controls}>
                <Pressable
                  onPress={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.background,
                      opacity: idx === 0 ? 0.35 : 1,
                    },
                  ]}>
                  <Text style={[styles.iconText, { color: theme.text }]}>↑</Text>
                </Pressable>
                <Pressable
                  onPress={() => moveItem(idx, 1)}
                  disabled={idx === pdfs.length - 1}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.background,
                      opacity: idx === pdfs.length - 1 ? 0.35 : 1,
                    },
                  ]}>
                  <Text style={[styles.iconText, { color: theme.text }]}>↓</Text>
                </Pressable>
                <Pressable
                  onPress={() => removeItem(item.id)}
                  style={[styles.iconBtn, { backgroundColor: theme.dangerSoft }]}>
                  <Text style={[styles.iconText, { color: theme.danger }]}>✕</Text>
                </Pressable>
              </View>
            </SurfaceCard>
          ))}
        </View>
      )}

      {pdfs.length > 0 && (
        <View style={styles.footerAction}>
          <ActionButton
            label={processing ? 'Merging PDFs...' : `Merge ${pdfs.length} PDFs`}
            onPress={handleMerge}
            disabled={pdfs.length < 2}
            loading={processing}
          />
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
    padding: 18,
    gap: 14,
    paddingBottom: 32,
  },
  emptyCard: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  list: {
    gap: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 10,
  },
  pdfTag: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfTagText: {
    fontSize: 12,
    fontWeight: '800',
  },
  itemMeta: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  itemDetail: {
    fontSize: 12,
  },
  controls: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 14,
    fontWeight: '800',
  },
  footerAction: {
    gap: 8,
    marginTop: 4,
  },
});
