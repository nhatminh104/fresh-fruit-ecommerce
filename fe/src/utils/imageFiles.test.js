import { describe, expect, it } from 'vitest';
import { imageFileError, moveToFront, removeAt } from './imageFiles';
import { assetUrl } from './assetUrl';

const file = (name, type, size = 1000) => ({ name, type, size });

describe('imageFileError', () => {
  it('nhận JPG, PNG, WebP tới 5MB', () => {
    expect(imageFileError(file('xoai.jpg', 'image/jpeg'))).toBeNull();
    expect(imageFileError(file('xoai.png', 'image/png', 5 * 1024 * 1024))).toBeNull();
    expect(imageFileError(file('xoai.webp', 'image/webp'))).toBeNull();
  });
  it('từ chối định dạng khác và file quá lớn', () => {
    expect(imageFileError(file('logo.svg', 'image/svg+xml'))).toBe('"logo.svg" không phải ảnh JPG, PNG hoặc WebP');
    expect(imageFileError(file('anh.gif', 'image/gif'))).toMatch(/không phải ảnh/);
    expect(imageFileError(file('to.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1))).toBe('"to.jpg" lớn hơn 5MB');
    expect(imageFileError(undefined)).toBe('Chưa chọn ảnh');
  });
});

describe('moveToFront / removeAt', () => {
  it('đưa ảnh lên làm ảnh chính, giữ thứ tự còn lại', () => {
    expect(moveToFront(['a', 'b', 'c'], 2)).toEqual(['c', 'a', 'b']);
    expect(moveToFront(['a', 'b'], 0)).toEqual(['a', 'b']);
    expect(moveToFront(['a'], 5)).toEqual(['a']);
  });
  it('xóa đúng vị trí', () => {
    expect(removeAt(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  });
});

describe('assetUrl', () => {
  it('ảnh tải lên được ghép với origin của API', () => {
    expect(assetUrl('/uploads/images/x.jpg', 'http://localhost:5001/api')).toBe('http://localhost:5001/uploads/images/x.jpg');
    expect(assetUrl('/uploads/images/x.jpg', 'https://shop.example.com/api')).toBe('https://shop.example.com/uploads/images/x.jpg');
  });
  it('link ngoài và giá trị rỗng giữ nguyên', () => {
    expect(assetUrl('https://upload.wikimedia.org/a.jpg', 'http://localhost:5001/api')).toBe('https://upload.wikimedia.org/a.jpg');
    expect(assetUrl(undefined)).toBeUndefined();
    expect(assetUrl('')).toBe('');
  });
});
