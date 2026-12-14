# Licensed under the MIT License
# https://github.com/craigahobbs/simple-lint/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))


# Include javascript-build
include Makefile.base


clean:
	rm -rf Makefile.base jsdoc.json


# simple-lint lints itself ("npx simple-lint" runs this package's bin), so don't install it
SIMPLE_LINT_VERSION :=
LINT_ARGS := $(LINT_ARGS) bin/ tools/


help:
	@echo "            [simple-lint]"


# Copy the static documentation (rule pages)
doc:
	cp -R static/* build/doc/
