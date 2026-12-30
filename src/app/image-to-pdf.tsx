import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { imagesToPdf } from '@/utils/pdfBuilder';
import { addRecentFile } from '@/utils/recentFiles';

interface SelectedImageItem {
  id: string;
  uri: string;
  name: string;
  mimeType?: string;
  size: number;
  width: number;
  height: number;
}

export default function ImageToPdfScreen() {
  const theme = useTheme();
  const [images, setImages] = useState<SelectedImageItem[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [processing, setProcessing] = useState(false);

  const handlePickImages = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Gallery Access Denied',
          'Please allow photo library access in Settings to select images.'
        );
        return;
      }

      setLoadingImages(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        allowsMultipleSelection: true,
        selectionLimit: 0,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      // Let the loader paint before reading file sizes for selected assets
      await new Promise((resolve) => setTimeout(resolve, 0));

      const startIndex = images.length;
      const mapped: SelectedImageItem[] = [];
      for (let index = 0; index < result.assets.length; index++) {
        const asset = result.assets[index];
        mapped.push({
          id: `${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
          uri: asset.uri,
          name: asset.fileName ?? `Image_${startIndex + index + 1}.jpg`,
          mimeType: asset.mimeType ?? undefined,
          size: asset.fileSize ?? getFileSize(asset.uri),
          width: asset.width,
          height: asset.height,
        });
        // Keep the spinner smooth when loading large batches
        if ((index + 1) % 5 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      setImages((prev) => [...prev, ...mapped]);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to pick images.';
      Alert.alert('Picker Error', message);
    } finally {
      setLoadingImages(false);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setImages((prev) => prev.filter((item) => item.id !== id));
  };

  const handleConvert = async () => {
    if (images.length === 0) {
      Alert.alert('No Images', 'Add at least one image to create a PDF.');
      return;
    }

    setProcessing(true);
    try {
      const res = await imagesToPdf(
        images.map((img) => ({
          uri: img.uri,
          name: img.name,
          mimeType: img.mimeType,
          size: img.size,
        }))
      );

      await addRecentFile({
        name: res.fileName,
        type: 'pdf',
        tool: 'img2pdf',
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
          extraInfo: `${res.pageCount} page${res.pageCount === 1 ? '' : 's'}`,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF conversion failed.';
      Alert.alert('Conversion Error', message);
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
        label={images.length === 0 ? 'Select Images' : '+ Add More Images'}
        onPress={handlePickImages}
        variant={images.length === 0 ? 'primary' : 'secondary'}
        disabled={processing || loadingImages}
      />

      {loadingImages && (
        <SurfaceCard style={styles.loadingCard}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingTitle, { color: theme.text }]}>
            Loading images...
          </Text>
          <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
            Preparing your selected photos.
          </Text>
        </SurfaceCard>
      )}

      {images.length === 0 && !loadingImages ? (
        <SurfaceCard style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No images selected yet
          </Text>
          <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
            Pick one or more photos, reorder pages, and export a single PDF offline.
          </Text>
        </SurfaceCard>
      ) : images.length > 0 ? (
        <View style={styles.list}>
          {images.map((item, idx) => (
            <SurfaceCard key={item.id} style={styles.itemCard}>
              <Image
                source={{ uri: item.uri }}
                style={[styles.thumb, { backgroundColor: theme.backgroundSelected }]}
                contentFit="cover"
              />
              <View style={styles.itemMeta}>
                <Text style={[styles.itemName, { color: theme.text }]} numberOfLines={1}>
                  {idx + 1}. {item.name}
                </Text>
                <Text style={[styles.itemDetail, { color: theme.textSecondary }]}>
                  {item.width}×{item.height} · {formatBytes(item.size)}
                </Text>
              </View>
              <View style={styles.controls}>
                <Pressable
                  onPress={() => moveItem(idx, -1)}
                  disabled={idx === 0 || processing || loadingImages}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.background,
                      opacity: idx === 0 || processing || loadingImages ? 0.35 : 1,
                    },
                  ]}>
                  <Text style={[styles.iconText, { color: theme.text }]}>↑</Text>
                </Pressable>
                <Pressable
                  onPress={() => moveItem(idx, 1)}
                  disabled={idx === images.length - 1 || processing || loadingImages}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.background,
                      opacity:
                        idx === images.length - 1 || processing || loadingImages
                          ? 0.35
                          : 1,
                    },
                  ]}>
                  <Text style={[styles.iconText, { color: theme.text }]}>↓</Text>
                </Pressable>
                <Pressable
                  onPress={() => removeItem(item.id)}
                  disabled={processing || loadingImages}
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: theme.dangerSoft,
                      opacity: processing || loadingImages ? 0.35 : 1,
                    },
                  ]}>
                  <Text style={[styles.iconText, { color: theme.danger }]}>✕</Text>
                </Pressable>
              </View>
            </SurfaceCard>
          ))}
        </View>
      ) : null}

      {images.length > 0 && (
        <View style={styles.footerAction}>
          <ActionButton
            label={
              processing
                ? 'Creating PDF...'
                : `Convert ${images.length} Image${images.length === 1 ? '' : 's'} to PDF`
            }
            onPress={handleConvert}
            loading={processing}
            disabled={loadingImages}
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
  loadingCard: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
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
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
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
