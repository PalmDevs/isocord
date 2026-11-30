package me.palmdevs.isocord.chat.media

import android.content.Context
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache

/** Played files on disk. One per [directory] and process: a second `SimpleCache` on the same directory throws. */
@UnstableApi
internal class MediaCache(private val directory: String, private val bytes: Long) {
  private var cache: SimpleCache? = null

  @Synchronized
  private fun get(context: Context): SimpleCache = cache ?: SimpleCache(
    context.applicationContext.cacheDir.resolve(directory),
    LeastRecentlyUsedCacheEvictor(bytes),
    StandaloneDatabaseProvider(context.applicationContext),
  ).also { cache = it }

  /** Reads what is on disk and the rest from [upstream], which it keeps. */
  fun source(context: Context, upstream: DataSource.Factory): DataSource.Factory = CacheDataSource.Factory()
    .setCache(get(context))
    .setUpstreamDataSourceFactory(upstream)
    .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
}
