// macOS, run from the repository root:
// clang -O3 -fobjc-arc -Wno-deprecated-declarations -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreVideo -framework Vision -framework CoreGraphics scripts/ocr.m -o /tmp/ocr
// /tmp/ocr INPUT.mp4 [samples_per_second [start_seconds [end_seconds]]] > samples.tsv
//
// Output is headerless UTF-8 TSV. Each row is a source presentation timestamp in
// seconds and a subtitle reading. An empty reading means no subtitle was detected.
// This is a review aid. Check the source for names, counts and exact locations.
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <Vision/Vision.h>

// Only these two proportions depend on the subtitle layout of 普坝攻略0.mp4.
// Use the entire width: longer subtitles extend across the map at the left.
static const double subtitleTop = 0.882;
static const double subtitleHeight = 0.111;
enum { batchSize = 12 };

// Stack several strips vertically so Vision runs once per batch, preserving the
// original luminance and character outlines. The caller owns the pixel storage.
static void recognize(const UInt8 *pixels, size_t width, size_t lineHeight,
                      const double *times, int count) {
    size_t height = count * lineHeight;
    CGColorSpaceRef color = CGColorSpaceCreateDeviceGray();
    CGDataProviderRef provider = CGDataProviderCreateWithData(NULL, pixels, width * height, NULL);
    CGImageRef image = CGImageCreate(width, height, 8, 8, width, color, (CGBitmapInfo)kCGImageAlphaNone,
                                     provider, NULL, false, kCGRenderingIntentDefault);
    CGDataProviderRelease(provider);
    CGColorSpaceRelease(color);
    if (!image) {
        fprintf(stderr, "Cannot create OCR image at %.3f\n", times[0]);
        exit(1);
    }

    VNRecognizeTextRequest *request = [VNRecognizeTextRequest new];
    request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
    request.recognitionLanguages = @[@"zh-Hans", @"en-US"];
    request.usesLanguageCorrection = NO;
    request.minimumTextHeight = 0.24 / count;
    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:image options:@{}];
    CGImageRelease(image);
    NSError *error = nil;
    if (![handler performRequests:@[request] error:&error]) {
        fprintf(stderr, "OCR failed at %.3f: %s\n", times[0], error.description.UTF8String);
        exit(1);
    }

    // Vision coordinates start at the bottom left. Reassemble split captions
    // from left to right and skip small in-game UI labels.
    NSMutableString *lines[batchSize];
    for (int i = 0; i < count; i++) lines[i] = [NSMutableString string];
    NSArray *observations = [request.results sortedArrayUsingComparator:
        ^NSComparisonResult(VNRecognizedTextObservation *a, VNRecognizedTextObservation *b) {
            return [@(a.boundingBox.origin.x) compare:@(b.boundingBox.origin.x)];
        }];
    for (VNRecognizedTextObservation *box in observations) {
        int row = (int)floor(count * (1.0 - CGRectGetMidY(box.boundingBox)));
        if (row < 0 || row >= count || CGRectGetHeight(box.boundingBox) * count < 0.30) continue;
        NSString *line = [box topCandidates:1].firstObject.string;
        if (line) [lines[row] appendString:line];
    }
    for (int i = 0; i < count; i++) {
        NSString *text = [[lines[i] componentsSeparatedByCharactersInSet:
            [NSCharacterSet characterSetWithCharactersInString:@"\t\r\n"]] componentsJoinedByString:@" "];
        printf("%.3f\t%s\n", times[i], text.UTF8String);
    }
    fflush(stdout);
}

static double parseNumber(const char *s) {
    char *end;
    double value = strtod(s, &end);
    return end == s || *end || !isfinite(value) ? NAN : value;
}

static int usage(void) {
    fprintf(stderr, "Usage: ocr INPUT.mp4 [samples_per_second [start_seconds [end_seconds]]]\n");
    return 2;
}

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc < 2 || argc > 5) return usage();
        NSURL *url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[1]]];
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];
        AVAssetTrack *track = [asset tracksWithMediaType:AVMediaTypeVideo].firstObject;
        if (!track) {
            fprintf(stderr, "No readable video track in %s\n", argv[1]);
            return 1;
        }
        double rate = argc >= 3 ? parseNumber(argv[2]) : 2;
        double start = argc >= 4 ? parseNumber(argv[3]) : 0;
        double end = argc >= 5 ? parseNumber(argv[4]) : CMTimeGetSeconds(asset.duration);
        if (!(rate > 0 && start >= 0 && end > start && isfinite(end))) return usage();

        NSError *error = nil;
        AVAssetReader *reader = [[AVAssetReader alloc] initWithAsset:asset error:&error];
        if (!reader) {
            fprintf(stderr, "%s\n", error.description.UTF8String);
            return 1;
        }
        reader.timeRange = CMTimeRangeFromTimeToTime(CMTimeMakeWithSeconds(start, 60000),
                                                     CMTimeMakeWithSeconds(end, 60000));
        NSDictionary *settings = @{
            (id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange)
        };
        AVAssetReaderTrackOutput *output = [[AVAssetReaderTrackOutput alloc] initWithTrack:track
                                                                          outputSettings:settings];
        output.alwaysCopiesSampleData = NO;
        [reader addOutput:output];
        if (![reader startReading]) {
            fprintf(stderr, "%s\n", reader.error.description.UTF8String);
            return 1;
        }

        size_t w = 0, h = 0;
        int n = 0;
        double next = start, times[batchSize];
        // Keep the backing store alive across the per-frame autorelease pools.
        NSMutableData *buffer = nil;
        while (1) @autoreleasepool {
            CMSampleBufferRef sample = [output copyNextSampleBuffer];
            if (!sample) break;
            double t = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sample));
            if (t + 1e-6 < next) {
                CFRelease(sample);
                continue;
            }
            next += 1 / rate;

            CVPixelBufferRef frame = CMSampleBufferGetImageBuffer(sample);
            if (!frame || CVPixelBufferLockBaseAddress(frame, kCVPixelBufferLock_ReadOnly) != kCVReturnSuccess) {
                fprintf(stderr, "Unable to read pixels at %.3f\n", t);
                CFRelease(sample);
                return 1;
            }
            size_t width = CVPixelBufferGetWidthOfPlane(frame, 0);
            size_t height = CVPixelBufferGetHeightOfPlane(frame, 0);
            size_t stride = CVPixelBufferGetBytesPerRowOfPlane(frame, 0);
            size_t top = (size_t)(height * subtitleTop);
            if (!buffer) {
                w = width;
                h = (size_t)(height * subtitleHeight);
                buffer = [NSMutableData dataWithLength:w * h * batchSize];
            }
            const UInt8 *src = CVPixelBufferGetBaseAddressOfPlane(frame, 0);
            if (!src || !w || !h || width != w || top + h > height) {
                fprintf(stderr, "Unsupported frame dimensions at %.3f\n", t);
                CVPixelBufferUnlockBaseAddress(frame, kCVPixelBufferLock_ReadOnly);
                CFRelease(sample);
                return 1;
            }
            UInt8 *line = (UInt8 *)buffer.mutableBytes + w * h * n;
            for (size_t y = 0; y < h; y++) memcpy(line + y * w, src + (y + top) * stride, w);
            CVPixelBufferUnlockBaseAddress(frame, kCVPixelBufferLock_ReadOnly);
            CFRelease(sample);
            times[n++] = t;
            if (n == batchSize) {
                recognize(buffer.bytes, w, h, times, n);
                n = 0;
            }
        }
        if (n) recognize(buffer.bytes, w, h, times, n);
        if (reader.status == AVAssetReaderStatusFailed) {
            fprintf(stderr, "%s\n", reader.error.description.UTF8String);
            return 1;
        }
        return 0;
    }
}
