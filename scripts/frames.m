// Exact source frames in presentation time. The only input is the user's local video.
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <ImageIO/ImageIO.h>

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc < 4) { fprintf(stderr,"usage: frames INPUT OUTPUT_DIR SECOND ...\n"); return 2; }
        NSString *source = [NSString stringWithUTF8String:argv[1]];
        NSString *out = [NSString stringWithUTF8String:argv[2]];
        NSError *err = nil;
        if (![NSFileManager.defaultManager createDirectoryAtPath:out withIntermediateDirectories:YES attributes:nil error:&err]) {
            NSLog(@"%@", err); return 2;
        }
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:source]
                          options:@{AVURLAssetPreferPreciseDurationAndTimingKey:@YES}];
        AVAssetImageGenerator *reader = [[AVAssetImageGenerator alloc] initWithAsset:asset];
        reader.appliesPreferredTrackTransform = YES;
        reader.requestedTimeToleranceBefore = kCMTimeZero;
        reader.requestedTimeToleranceAfter = kCMTimeZero;
        if (![asset tracksWithMediaType:AVMediaTypeVideo].count) { NSLog(@"Cannot open %@", source); return 1; }
        for (int i=3; i<argc; i++) @autoreleasepool {
            char *end = NULL;
            double t = strtod(argv[i], &end);
            if (end == argv[i] || *end || !isfinite(t) || t<0 || t >= CMTimeGetSeconds(asset.duration)) return 2;
            NSString *name = [[NSString stringWithUTF8String:argv[i]] stringByAppendingString:@".jpg"];
            NSURL *file = [NSURL fileURLWithPath:[out stringByAppendingPathComponent:name]];
            CMTime actual;
            CGImageRef img = [reader copyCGImageAtTime:CMTimeMakeWithSeconds(t, 600000) actualTime:&actual error:&err];
            if (!img) { NSLog(@"%.3f %@", t, err); return 1; }
            CGImageDestinationRef target = CGImageDestinationCreateWithURL((__bridge CFURLRef)file, CFSTR("public.jpeg"), 1, NULL);
            if (!target) { CGImageRelease(img); return 1; }
            CGImageDestinationAddImage(target, img, (__bridge CFDictionaryRef)@{(id)kCGImageDestinationLossyCompressionQuality:@0.98});
            BOOL ok = CGImageDestinationFinalize(target);
            CFRelease(target);
            CGImageRelease(img);
            if (!ok) return 1;
            printf("%s\t%.6f\n",argv[i], CMTimeGetSeconds(actual));
            fflush(stdout);
        }
    }
    return 0;
}
